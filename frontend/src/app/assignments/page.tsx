"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { useModalClose } from "@/lib/use-modal-close";
import { FormInput } from "@/components/ui/form-field";
import {
  EmployeeAssignmentItem,
  SafeUser,
  ProjectItem,
  ModuleWithStats,
  SessionUser,
} from "@/lib/types";
import MultiSelect from "@/components/ui/multi-select";
import SingleSelect from "@/components/ui/single-select";
import { UserPlus, Search, Loader2, CheckCircle2, XCircle, Plus, X } from "lucide-react";

export default function AssignmentsPage() {
  const { success, error } = useToast();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [assignments, setAssignments] = useState<EmployeeAssignmentItem[]>([]);
  const [employees, setEmployees] = useState<SafeUser[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { handleBackdropMouseDown } = useModalClose(isModalOpen, () => setIsModalOpen(false));
  const [employeeId, setEmployeeId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projectClients, setProjectClients] = useState<{ id: string; name: string }[]>([]);
  const [clientId, setClientId] = useState("");
  const [projectClientModules, setProjectClientModules] = useState<ModuleWithStats[]>([]);
  const [selectedModuleIds, setSelectedModuleIds] = useState<(string | number)[]>([]);
  const [saving, setSaving] = useState(false);

  const isManagerOrAdmin = user?.role === "ADMIN" || user?.role === "MANAGER";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, aRes, uRes, pRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/assignments"),
        fetch("/api/users"),
        fetch("/api/projects"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setUser(me.user || null);
      }
      if (aRes.ok) {
        const ad = await aRes.json();
        setAssignments(ad.assignments || []);
      }
      if (uRes.ok) {
        const ud = await uRes.json();
        setEmployees((ud.users || []).filter((u: SafeUser) => u.isActive !== false));
      }
      if (pRes.ok) {
        const pd = await pRes.json();
        setProjects(pd.projects || []);
      }
    } catch {
      error("Error", "Failed to load assignments");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load clients for selected project
  useEffect(() => {
    if (!projectId) {
      setProjectClients([]);
      setClientId("");
      setProjectClientModules([]);
      setSelectedModuleIds([]);
      return;
    }
    fetch(`/api/projects/${projectId}/clients`)
      .then((r) => (r.ok ? r.json() : { clients: [] }))
      .then((d) => {
        setProjectClients(d.clients || []);
        setClientId("");
        setProjectClientModules([]);
        setSelectedModuleIds([]);
      })
      .catch(() => {});
  }, [projectId]);

  // Load modules for selected project + client
  useEffect(() => {
    if (!projectId || !clientId) {
      setProjectClientModules([]);
      setSelectedModuleIds([]);
      return;
    }
    fetch(`/api/projects/${projectId}/clients/${clientId}/modules`)
      .then((r) => (r.ok ? r.json() : { modules: [] }))
      .then((d) => {
        setProjectClientModules(d.modules || []);
        setSelectedModuleIds([]);
      })
      .catch(() => {});
  }, [projectId, clientId]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !projectId || !clientId || selectedModuleIds.length === 0) {
      error("Validation", "Select employee, project, client, and at least one module.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          projectId,
          clientId,
          moduleIds: selectedModuleIds.map(String),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign employee");
      success("Employee Assigned", "Project-client-module assignment saved.");
      setIsModalOpen(false);
      loadData();
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Could not assign employee");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (a: EmployeeAssignmentItem) => {
    const nextStatus = a.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      const res = await fetch(`/api/assignments/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed");
      setAssignments((prev) =>
        prev.map((item) => (item.id === a.id ? { ...item, status: nextStatus } : item))
      );
      success("Updated", `Assignment marked ${nextStatus}`);
    } catch {
      error("Error", "Could not update assignment");
    }
  };

  const filtered = assignments.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.employeeName.toLowerCase().includes(q) ||
      a.projectName.toLowerCase().includes(q) ||
      a.clientName.toLowerCase().includes(q) ||
      a.moduleName.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell>
      <div className="w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <UserPlus className="w-6 h-6 text-blue-600" />
              <span>Employee Project &amp; Module Assignments</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Assign employees to specific Project &rarr; Client &rarr; Module combinations.
            </p>
          </div>

          {isManagerOrAdmin && (
            <button
              onClick={() => {
                setEmployeeId("");
                setProjectId("");
                setClientId("");
                setSelectedModuleIds([]);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Assign Employee</span>
            </button>
          )}
        </div>

        <FormInput
          type="text"
          containerClassName="max-w-md"
          leftIcon={<Search className="w-4 h-4" />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by employee, project, client, module..."
          className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
        />

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Employee</th>
                    <th className="py-3 px-4 font-semibold">Department</th>
                    <th className="py-3 px-4 font-semibold">Project</th>
                    <th className="py-3 px-4 font-semibold">Client</th>
                    <th className="py-3 px-4 font-semibold">Module</th>
                    <th className="py-3 px-4 font-semibold">Assigned Date</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filtered.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {a.employeeName}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{a.departmentName}</td>
                      <td className="py-3 px-4 font-medium text-blue-600 dark:text-blue-400">
                        {a.projectKey} &bull; {a.projectName}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{a.clientName}</td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                        {a.moduleName}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">{a.assignedDate}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          disabled={!isManagerOrAdmin}
                          onClick={() => isManagerOrAdmin && handleToggleStatus(a)}
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            a.status === "ACTIVE"
                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                          } ${isManagerOrAdmin ? "cursor-pointer" : ""}`}
                        >
                          {a.status === "ACTIVE" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>{a.status}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                        No assignments found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Assign Employee Modal */}
        {isModalOpen && (
          <div
            onMouseDown={handleBackdropMouseDown}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Assign Employee to Project Module
                </h2>
                <button onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAssign} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">1. Employee *</label>
                  <SingleSelect
                    options={[
                      { value: "", label: "Select Employee..." },
                      ...employees.map((emp) => ({
                        value: String(emp.id),
                        label: `${emp.name} (${emp.role})`,
                      })),
                    ]}
                    value={employeeId}
                    onChange={(val) => setEmployeeId(String(val))}
                    isSearch
                    placeholder="Select Employee..."
                    selectStyle="py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">2. Project *</label>
                  <SingleSelect
                    options={[
                      { value: "", label: "Select Project..." },
                      ...projects.map((p) => ({
                        value: p.id,
                        label: `${p.projectKey} • ${p.name}`,
                      })),
                    ]}
                    value={projectId}
                    onChange={(val) => setProjectId(String(val))}
                    isSearch
                    placeholder="Select Project..."
                    selectStyle="py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">3. Client (in Project) *</label>
                  <SingleSelect
                    options={[
                      {
                        value: "",
                        label: !projectId
                          ? "Select a project first..."
                          : projectClients.length === 0
                          ? "No clients assigned to project"
                          : "Select Client...",
                      },
                      ...projectClients.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                    value={clientId}
                    onChange={(val) => setClientId(String(val))}
                    disabled={!projectId}
                    isSearch
                    placeholder={
                      !projectId
                        ? "Select a project first..."
                        : projectClients.length === 0
                        ? "No clients assigned to project"
                        : "Select Client..."
                    }
                    selectStyle="py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">4. Modules (in Project &amp; Client) *</label>
                  <MultiSelect
                    options={projectClientModules.map((m) => ({
                      value: String(m.id),
                      label: m.moduleCode ? `${m.moduleCode} • ${m.name}` : m.name,
                    }))}
                    value={selectedModuleIds}
                    onChange={setSelectedModuleIds}
                    placeholder={
                      !clientId
                        ? "Select a client first..."
                        : projectClientModules.length === 0
                        ? "No modules assigned for this client in project"
                        : "Select modules..."
                    }
                    isSearch
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Assignment</span>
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
