"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { ModuleWithStats, ClientWithStats } from "@/lib/types";
import { formatMinutes } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import MultiSelect from "@/components/ui/multi-select";
import SingleSelect from "@/components/ui/single-select";
import {
  Layers,
  Plus,
  Briefcase,
  Clock,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Search,
  Loader2,
  X,
} from "lucide-react";

export default function ModulesPage() {
  const [modules, setModules] = useState<ModuleWithStats[]>([]);
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedClientFilter, setSelectedClientFilter] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [moduleToEdit, setModuleToEdit] = useState<ModuleWithStats | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [moduleCode, setModuleCode] = useState("");
  const [description, setDescription] = useState("");
  const [moduleRows, setModuleRows] = useState<{ name: string; moduleCode: string; description: string }[]>([
    { name: "", moduleCode: "", description: "" },
  ]);
  const [selectedClientIds, setSelectedClientIds] = useState<(string | number)[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const { success, error } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, cRes] = await Promise.all([
        fetch("/api/modules"),
        fetch("/api/clients"),
      ]);

      if (mRes.ok) {
        const m = await mRes.json();
        setModules(m.modules || []);
      }
      if (cRes.ok) {
        const c = await cRes.json();
        setClients(c.clients || []);
      }
    } catch {
      error("Error", "Failed to load modules");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setModuleToEdit(null);
    setName("");
    setModuleCode("");
    setDescription("");
    setModuleRows([{ name: "", moduleCode: "", description: "" }]);
    setSelectedClientIds(
      selectedClientFilter !== "ALL"
        ? [selectedClientFilter]
        : clients.length > 0
        ? [String(clients[0].id)]
        : []
    );
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (m: ModuleWithStats) => {
    setModuleToEdit(m);
    setName(m.name);
    setModuleCode(m.moduleCode || "");
    setDescription(m.description || "");
    const assigned =
      m.clientIds && m.clientIds.length > 0
        ? m.clientIds.map(String)
        : m.clientId
        ? [String(m.clientId)]
        : [];
    setSelectedClientIds(assigned);
    setIsActive(m.isActive);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clientIdsPayload = selectedClientIds.map(String).filter(Boolean);
    if (clientIdsPayload.length === 0) {
      error("Validation", "Please select at least one client");
      return;
    }

    if (moduleToEdit) {
      if (!name.trim()) {
        error("Validation", "Module name is required");
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch(`/api/modules/${moduleToEdit.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            moduleCode: moduleCode.trim() || null,
            description: description.trim() || null,
            clientIds: clientIdsPayload,
            isActive,
          }),
        });
        if (res.ok) {
          success("Module Updated", `Saved ${name} for ${clientIdsPayload.length} client(s)`);
          setIsModalOpen(false);
          loadData();
        } else {
          const d = await res.json();
          error("Error", d.error || "Failed to save module");
        }
      } catch {
        error("Error", "Failed to save module");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Create mode: expand any comma-separated names and filter out empty rows
    const expandedModules: { name: string; moduleCode: string | null; description: string | null; isActive: boolean }[] = [];
    for (const row of moduleRows) {
      const parts = row.name
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      parts.forEach((part) => {
        expandedModules.push({
          name: part,
          moduleCode: parts.length === 1 && row.moduleCode.trim() ? row.moduleCode.trim() : null,
          description: row.description.trim() || null,
          isActive,
        });
      });
    }

    if (expandedModules.length === 0) {
      error("Validation", "Please enter at least one module name");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/modules/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientIds: clientIdsPayload,
          modules: expandedModules,
        }),
      });

      const d = await res.json();
      if (res.ok) {
        const count = d.modules?.length || expandedModules.length;
        const skippedMsg = d.skipped?.length ? ` (Skipped existing: ${d.skipped.join(", ")})` : "";
        success("Modules Assigned", `Created ${count} module assignment(s)${skippedMsg}`);
        setIsModalOpen(false);
        loadData();
      } else {
        error("Error", d.error || "Failed to create modules");
      }
    } catch {
      error("Error", "Failed to create modules");
    } finally {
      setSubmitting(false);
    }
  };

  const [moduleToDelete, setModuleToDelete] = useState<ModuleWithStats | null>(null);
  const [deletingModule, setDeletingModule] = useState(false);

  const handleDeleteModule = (m: ModuleWithStats) => {
    setModuleToDelete(m);
  };

  const confirmDeleteModule = async () => {
    if (!moduleToDelete) return;
    setDeletingModule(true);
    try {
      const res = await fetch(`/api/modules/${moduleToDelete.id}`, { method: "DELETE" });
      if (res.ok) {
        success("Deleted", `Removed module ${moduleToDelete.name}`);
        setModuleToDelete(null);
        loadData();
      } else {
        error("Error", "Failed to delete module");
      }
    } catch {
      error("Error", "Failed to delete module");
    } finally {
      setDeletingModule(false);
    }
  };

  const filtered = modules.filter((m) => {
    const clientNames = (m.clients && m.clients.length > 0
      ? m.clients.map((c) => c.name)
      : m.client?.name
      ? [m.client.name]
      : []
    ).join(" ");
    const matchesSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      (m.moduleCode && m.moduleCode.toLowerCase().includes(search.toLowerCase())) ||
      (m.description && m.description.toLowerCase().includes(search.toLowerCase())) ||
      clientNames.toLowerCase().includes(search.toLowerCase());

    const assignedClientIds =
      m.clientIds && m.clientIds.length > 0
        ? m.clientIds.map(String)
        : m.clientId
        ? [String(m.clientId)]
        : [];
    const matchesClient =
      selectedClientFilter === "ALL" || assignedClientIds.includes(selectedClientFilter);

    return matchesSearch && matchesClient;
  });

  return (
    <AppShell>
      <ConfirmModal
        isOpen={moduleToDelete !== null}
        onClose={() => setModuleToDelete(null)}
        onConfirm={confirmDeleteModule}
        title={`Delete ${moduleToDelete?.name || "Module"}`}
        description={`Are you sure you want to delete module "${moduleToDelete?.name || ""}"?`}
        confirmText="Delete Module"
        variant="danger"
        loading={deletingModule}
      />
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Modules
              </h1>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                {modules.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Organize client deliverables into functional modules and feature components.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Module</span>
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="flex-1 w-full max-w-md relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search modules by name, description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="w-full sm:w-64">
            <SingleSelect
              options={[
                { value: "ALL", label: "Filter: All Clients" },
                ...clients.map((c) => ({
                  value: String(c.id),
                  label: `${c.name} (${c.company})`,
                })),
              ]}
              value={selectedClientFilter}
              onChange={(val) => setSelectedClientFilter(String(val))}
              isSearch
              placeholder="Filter: All Clients"
              selectStyle="py-2 text-xs sm:text-sm"
            />
          </div>
        </div>

        {/* Modules Grid */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-xs text-slate-400">Loading modules...</p>
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((m) => (
              <div
                key={m.id}
                className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold shrink-0 leading-none">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {m.name}
                        </h3>
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                          <Briefcase className="w-3 h-3 text-blue-500 shrink-0" />
                          <span className="truncate">
                            {m.clients && m.clients.length > 0
                              ? m.clients.map((c) => c.name).join(", ")
                              : m.client?.name || "Unassigned Client"}
                          </span>
                          {m.moduleCode && <span className="font-mono text-[10px] text-slate-400">({m.moduleCode})</span>}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 ${
                        m.isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                      }`}
                    >
                      {m.isActive ? "Active" : "Archived"}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {m.description || "No description provided."}
                  </p>
                </div>

                <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div>
                      <span className="text-[11px] text-slate-400 block">Tasks</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {m.taskCount || 0}
                      </span>
                    </div>

                    <div className="border-l border-slate-200 dark:border-slate-800 pl-3">
                      <span className="text-[11px] text-slate-400 block">Total Time</span>
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                        {formatMinutes(m.totalMinutes)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(m)}
                      className="p-1.5 inline-flex items-center justify-center shrink-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Edit module"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteModule(m)}
                      className="p-1.5 inline-flex items-center justify-center shrink-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Delete module"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400">
            No modules found.
          </div>
        )}

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {moduleToEdit ? "Edit Module" : "Assign Modules to Client"}
                </h2>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Clients (Multi-Select) <span className="text-rose-500">*</span>
                  </label>
                  <MultiSelect
                    options={clients.map((c) => ({
                      value: c.id,
                      label: `${c.name} (${c.company})`,
                    }))}
                    value={selectedClientIds}
                    onChange={setSelectedClientIds}
                    placeholder="Search & select one or more clients..."
                    isSearch
                  />
                </div>

                {moduleToEdit ? (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Module Code
                      </label>
                      <input
                        type="text"
                        placeholder="Auto (MOD-001)"
                        value={moduleCode}
                        onChange={(e) => setModuleCode(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 dark:text-slate-100 font-mono uppercase"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Module Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Authentication & SSO"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Description / Scope
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Brief description of features in this module..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 dark:text-slate-100 resize-none"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block font-semibold text-slate-700 dark:text-slate-300">
                        Modules for Selected Client <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setModuleRows((prev) => [...prev, { name: "", moduleCode: "", description: "" }])
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Another Module
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Add multiple rows or separate names with commas (e.g. CRM, Dashboard, Reports).
                    </p>
                    <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                      {moduleRows.map((row, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              required={idx === 0}
                              placeholder="Module Name(s), e.g. CRM, Dashboard"
                              value={row.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setModuleRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, name: val } : r))
                                );
                              }}
                              className="flex-1 px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              placeholder="Code (Auto)"
                              value={row.moduleCode}
                              onChange={(e) => {
                                const val = e.target.value;
                                setModuleRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, moduleCode: val } : r))
                                );
                              }}
                              className="w-24 px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 dark:text-slate-100 font-mono uppercase"
                            />
                            {moduleRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setModuleRows((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Remove row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            placeholder="Optional description / scope..."
                            value={row.description}
                            onChange={(e) => {
                              const val = e.target.value;
                              setModuleRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, description: val } : r))
                              );
                            }}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-blue-500 dark:text-slate-100 text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="isActiveModule"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <label
                    htmlFor="isActiveModule"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Active Module
                  </label>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{moduleToEdit ? "Update Module" : "Create Module"}</span>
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
