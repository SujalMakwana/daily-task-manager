"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { DepartmentItem, SafeUser } from "@/lib/types";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import SingleSelect from "@/components/ui/single-select";
import { Network, Plus, Edit2, Trash2, Users, Calendar, Loader2, X } from "lucide-react";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function DepartmentsPage() {
  const { success, error } = useToast();
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentItem | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [managerId, setManagerId] = useState("");
  const [workingDays, setWorkingDays] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  const [saving, setSaving] = useState(false);

  const [deptToDelete, setDeptToDelete] = useState<DepartmentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, uRes] = await Promise.all([fetch("/api/departments"), fetch("/api/users")]);
      if (dRes.ok) {
        const dd = await dRes.json();
        setDepartments(dd.departments || []);
      }
      if (uRes.ok) {
        const ud = await uRes.json();
        setUsers(ud.users || []);
      }
    } catch {
      error("Error", "Failed to load departments");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setManagerId("");
    setWorkingDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
    setIsModalOpen(true);
  };

  const openEdit = (d: DepartmentItem) => {
    setEditing(d);
    setName(d.name);
    setDescription(d.description || "");
    setManagerId(d.managerId || "");
    setWorkingDays(d.workingDays || ["Mon", "Tue", "Wed", "Thu", "Fri"]);
    setIsModalOpen(true);
  };

  const toggleDay = (day: string) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/departments/${editing.id}` : "/api/departments", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          managerId: managerId || null,
          workingDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save department");
      success(editing ? "Department Updated" : "Department Created", name.trim());
      setIsModalOpen(false);
      loadData();
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deptToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/departments/${deptToDelete.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      success("Deleted", `Department ${deptToDelete.name} removed.`);
      setDeptToDelete(null);
      loadData();
    } catch {
      error("Error", "Could not delete department");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell>
      <ConfirmModal
        isOpen={deptToDelete !== null}
        onClose={() => setDeptToDelete(null)}
        onConfirm={confirmDelete}
        title={`Delete ${deptToDelete?.name || "Department"}`}
        description="Are you sure? Employees in this department will become unassigned."
        confirmText="Delete Department"
        variant="danger"
        loading={deleting}
      />

      <div className="w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Network className="w-6 h-6 text-blue-600" />
              <span>Departments &amp; Working Days</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Organize teams by department, assign department leads, and configure working days.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Department</span>
          </button>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          </div>
        ) : departments.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
            No departments created yet. Click &ldquo;Add Department&rdquo; to get started.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((d) => (
              <div
                key={d.id}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{d.name}</h3>
                      {d.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{d.description}</p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                      <Users className="w-3 h-3" />
                      {d.employeeCount || 0}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Lead: <span className="font-semibold">{d.managerName || "Unassigned"}</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-1 pt-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1" />
                    {(d.workingDays || []).map((day) => (
                      <span
                        key={day}
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {day}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => openEdit(d)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => setDeptToDelete(d)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editing ? "Edit Department" : "Add Department"}
                </h2>
                <button onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Department Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Engineering, QA, Operations"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm resize-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Department Lead / Manager</label>
                  <SingleSelect
                    options={[
                      { value: "", label: "-- Select Lead --" },
                      ...users.map((u) => ({
                        value: String(u.id),
                        label: `${u.name} (${u.role})`,
                      })),
                    ]}
                    value={managerId}
                    onChange={(val) => setManagerId(String(val))}
                    isSearch
                    placeholder="-- Select Lead --"
                    selectStyle="py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1.5">Working Days</label>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEK_DAYS.map((day) => {
                      const active = workingDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                            active
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Department</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
