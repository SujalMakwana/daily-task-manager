"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import {
  ProjectItem,
  SafeUser,
  SessionUser,
  ProjectStatus,
  TaskPriority,
  ModuleWithStats,
} from "@/lib/types";
import { PROJECT_STATUS_LIST, PROJECT_STATUS_STYLES, PRIORITY_LIST } from "@/lib/constants";
import { ThemedDatePicker } from "@/components/ui/date-picker";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import MultiSelect from "@/components/ui/multi-select";
import SingleSelect from "@/components/ui/single-select";
import Link from "next/link";
import {
  FolderKanban,
  Plus,
  Search,
  Edit2,
  Trash2,
  Users,
  Calendar,
  Loader2,
  X,
  ArrowUpRight,
  Briefcase,
  Layers,
  ChevronDown,
} from "lucide-react";

interface ClientOption {
  id: string;
  name: string;
  company: string;
  isActive?: boolean;
}

export default function ProjectsPage() {
  const { success, error } = useToast();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [allModules, setAllModules] = useState<ModuleWithStats[]>([]);
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [projectKey, setProjectKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedClientIds, setSelectedClientIds] = useState<(string | number)[]>([]);
  const [clientModulesCache, setClientModulesCache] = useState<Record<string, ModuleWithStats[]>>({});
  const [loadingClientModules, setLoadingClientModules] = useState<Record<string, boolean>>({});
  const [selectedModulesByClient, setSelectedModulesByClient] = useState<Record<string, (string | number)[]>>({});
  const [expandedClientIds, setExpandedClientIds] = useState<Record<string, boolean>>({});
  const [showManualInputByClient, setShowManualInputByClient] = useState<Record<string, boolean>>({});
  const [quickModuleInputByClient, setQuickModuleInputByClient] = useState<Record<string, string>>({});
  const [addingModulesForClient, setAddingModulesForClient] = useState<Record<string, boolean>>({});
  const [managerId, setManagerId] = useState("");
  const [teamMemberIds, setTeamMemberIds] = useState<(string | number)[]>([]);
  const [startDate, setStartDate] = useState("");
  const [deadline, setDeadline] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [status, setStatus] = useState<ProjectStatus>("Planning");
  const [saving, setSaving] = useState(false);

  const [projectToDelete, setProjectToDelete] = useState<ProjectItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === "ADMIN";
  const isManagerOrAdmin = user?.role === "ADMIN" || user?.role === "MANAGER";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, pRes, cRes, mRes, uRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/projects"),
        fetch("/api/clients?active=true"),
        fetch("/api/modules?active=true"),
        fetch("/api/users"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setUser(me.user || null);
      }
      if (pRes.ok) {
        const pd = await pRes.json();
        setProjects(pd.projects || []);
      }
      if (cRes.ok) {
        const cd = await cRes.json();
        setClients(cd.clients || []);
      }
      if (mRes.ok) {
        const md = await mRes.json();
        setAllModules(md.modules || []);
      }
      if (uRes.ok) {
        const ud = await uRes.json();
        setUsers(ud.users || []);
      }
    } catch {
      error("Error", "Failed to load projects");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Fetch modules for each selected client (without duplicating or losing other clients)
  useEffect(() => {
    if (!isModalOpen) return;
    selectedClientIds.forEach((rawCid) => {
      const cid = String(rawCid);
      if (!clientModulesCache[cid] && !loadingClientModules[cid]) {
        setLoadingClientModules((prev) => ({ ...prev, [cid]: true }));
        fetch(`/api/modules?clientId=${cid}&active=true`)
          .then((r) => (r.ok ? r.json() : { modules: [] }))
          .then((d) => {
            setClientModulesCache((prev) => ({ ...prev, [cid]: d.modules || [] }));
          })
          .catch(() => { })
          .finally(() => {
            setLoadingClientModules((prev) => ({ ...prev, [cid]: false }));
          });
      }
    });
  }, [selectedClientIds, isModalOpen, clientModulesCache, loadingClientModules]);

  const handleClientsChange = (nextIds: (string | number)[]) => {
    const nextStrSet = new Set(nextIds.map(String));
    setSelectedClientIds(nextIds);
    // Clean up unselected client's module selections while preserving all others
    setSelectedModulesByClient((prev) => {
      const updated: Record<string, (string | number)[]> = {};
      Object.keys(prev).forEach((cid) => {
        if (nextStrSet.has(cid)) updated[cid] = prev[cid];
      });
      return updated;
    });
    setExpandedClientIds((prev) => {
      const updated: Record<string, boolean> = {};
      Object.keys(prev).forEach((cid) => {
        if (nextStrSet.has(cid)) updated[cid] = prev[cid];
      });
      return updated;
    });
  };

  const toggleClientAccordion = (cid: string) => {
    setExpandedClientIds((prev) => ({
      ...prev,
      [cid]: !prev[cid],
    }));
  };

  const handleQuickAddModules = async (cid: string, cName: string) => {
    const raw = (quickModuleInputByClient[cid] || "").trim();
    const names = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) {
      error("Validation", `Enter one or more module names (comma-separated) for ${cName}`);
      return;
    }

    setAddingModulesForClient((prev) => ({ ...prev, [cid]: true }));
    try {
      const res = await fetch("/api/modules/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: cid, modules: names, linkIfExists: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        error("Error", data.error || "Failed to add modules");
        return;
      }
      const created: ModuleWithStats[] = data.modules || [];
      setClientModulesCache((prev) => ({
        ...prev,
        [cid]: [...(prev[cid] || []), ...created],
      }));
      setAllModules((prev) => [...prev, ...created]);
      setSelectedModulesByClient((prev) => ({
        ...prev,
        [cid]: [
          ...(prev[cid] || []),
          ...created.map((m) => String(m.id)).filter((id) => !(prev[cid] || []).map(String).includes(id)),
        ],
      }));
      setQuickModuleInputByClient((prev) => ({ ...prev, [cid]: "" }));
      setShowManualInputByClient((prev) => ({ ...prev, [cid]: false }));
      success("Modules Added", `Created & selected ${created.length} module(s) for ${cName}`);
    } catch {
      error("Error", "Failed to add modules");
    } finally {
      setAddingModulesForClient((prev) => ({ ...prev, [cid]: false }));
    }
  };

  const openCreate = () => {
    setEditing(null);
    setProjectKey("");
    setName("");
    setDescription("");
    setSelectedClientIds([]);
    setClientModulesCache({});
    setLoadingClientModules({});
    setSelectedModulesByClient({});
    setExpandedClientIds({});
    setShowManualInputByClient({});
    setManagerId("");
    setTeamMemberIds([]);
    setStartDate("");
    setDeadline("");
    setPriority("MEDIUM");
    setStatus("Planning");
    setIsModalOpen(true);
  };

  const openEdit = (p: ProjectItem) => {
    setEditing(p);
    setProjectKey(p.projectKey);
    setName(p.name);
    setDescription(p.description || "");
    const existingClients = p.clients || [];
    setSelectedClientIds(existingClients.map((ca) => ca.clientId));
    setClientModulesCache({});
    setLoadingClientModules({});
    const modMap: Record<string, (string | number)[]> = {};
    existingClients.forEach((ca) => {
      modMap[ca.clientId] = ca.moduleIds || [];
    });
    setSelectedModulesByClient(modMap);
    setExpandedClientIds({});
    setShowManualInputByClient({});
    setManagerId(p.managerId || "");
    setTeamMemberIds(p.teamMemberIds || []);
    setStartDate(p.startDate || "");
    setDeadline(p.deadline || "");
    setPriority(p.priority || "MEDIUM");
    setStatus(p.status);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (startDate && deadline && deadline < startDate) {
      error("Invalid Dates", "Deadline cannot be earlier than start date.");
      return;
    }

    setSaving(true);
    try {
      const clientAssignments = selectedClientIds.map((rawCid) => {
        const cid = String(rawCid);
        return {
          clientId: cid,
          moduleIds: (selectedModulesByClient[cid] || []).map(String),
        };
      });

      const payload = {
        ...(projectKey.trim() ? { projectKey: projectKey.trim().toUpperCase() } : {}),
        name: name.trim(),
        description: description.trim(),
        clientAssignments,
        managerId: managerId || null,
        teamMemberIds: teamMemberIds.map(String),
        startDate: startDate || null,
        deadline: deadline || null,
        priority,
        status,
      };
      const res = await fetch(editing ? `/api/projects/${editing.id}` : "/api/projects", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save project");
      success(editing ? "Project Updated" : "Project Created", name.trim());
      setIsModalOpen(false);
      loadData();
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Could not save project");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (p: ProjectItem, newStatus: ProjectStatus) => {
    try {
      const res = await fetch(`/api/projects/${p.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Could not update status");
      }
      setProjects((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, status: newStatus } : item))
      );
      success("Project Status Updated", `${p.name} is now ${newStatus}`);
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Status update failed");
    }
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${projectToDelete.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      success("Deleted", `Project ${projectToDelete.name} removed.`);
      setProjectToDelete(null);
      loadData();
    } catch {
      error("Error", "Could not delete project");
    } finally {
      setDeleting(false);
    }
  };

  const managers = users.filter((u) => u.role === "MANAGER" || u.role === "ADMIN");
  const clientNameMap = new Map(clients.map((c) => [c.id, c.name]));

  const filtered = projects.filter((p) => {
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.projectKey.toLowerCase().includes(q) ||
      (p.clientName && p.clientName.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q))
    );
  });

  return (
    <AppShell>
      <ConfirmModal
        isOpen={projectToDelete !== null}
        onClose={() => setProjectToDelete(null)}
        onConfirm={confirmDelete}
        title={`Delete ${projectToDelete?.name || "Project"}`}
        description="Are you sure? Project-client-module associations will be removed and linked tasks unlinked."
        confirmText="Delete Project"
        variant="danger"
        loading={deleting}
      />

      <div className="w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FolderKanban className="w-6 h-6 text-blue-600" />
              <span>Projects</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Multi-client projects with independent client-wise module assignments and progress tracking.
            </p>
          </div>

          {isAdmin && (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by key, name, or client..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="w-full sm:w-52">
            <SingleSelect
              options={[
                { value: "ALL", label: "All Project Statuses" },
                ...PROJECT_STATUS_LIST.map((s) => ({ value: s, label: s })),
              ]}
              value={statusFilter}
              onChange={(val) => setStatusFilter(String(val))}
              isSearch
              placeholder="All Project Statuses"
              selectStyle="py-2 text-xs sm:text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
            No projects found. {isAdmin ? "Click \"New Project\" to create one." : ""}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400">
                        {p.projectKey}
                      </span>
                      <Link
                        href={`/projects/${p.id}`}
                        className="block text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                      >
                        {p.name}
                      </Link>
                    </div>

                    {isManagerOrAdmin ? (
                      <div className="w-32 shrink-0">
                        <SingleSelect
                          options={PROJECT_STATUS_LIST.map((s) => ({ value: s, label: s }))}
                          value={p.status}
                          onChange={(val) => handleQuickStatus(p, String(val) as ProjectStatus)}
                          isSearch
                          selectStyle="py-1 text-[11px] font-bold"
                        />
                      </div>
                    ) : (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${PROJECT_STATUS_STYLES[p.status] || "bg-slate-100 text-slate-700"
                          }`}
                      >
                        {p.status}
                      </span>
                    )}
                  </div>

                  {p.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {p.description}
                    </p>
                  )}

                  {/* Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Task Progress</span>
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                        {p.overallProgress}% ({p.completedTasks}/{p.totalTasks})
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full transition-all"
                        style={{ width: `${p.overallProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] pt-1">
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                      <span className="text-slate-400 block">Pending</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{p.pendingTasks}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30">
                      <span className="text-emerald-600 dark:text-emerald-400 block">Completed</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">{p.completedTasks}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-rose-50/70 dark:bg-rose-950/30">
                      <span className="text-rose-600 dark:text-rose-400 block">Overdue</span>
                      <span className="font-bold text-rose-700 dark:text-rose-300">{p.overdueTasks}</span>
                    </div>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1 pt-1">
                    <p className="flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="truncate">
                        Clients ({p.clientCount ?? 0}):{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {p.clientName || "None"}
                        </strong>
                      </span>
                    </p>
                    <p>
                      Manager: <strong className="text-slate-700 dark:text-slate-200">{p.manager?.name || "Unassigned"}</strong>
                    </p>
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-indigo-500" />
                        {p.moduleCount ?? 0} modules
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {p.teamMemberIds.length} members
                      </span>
                    </div>
                    {(p.startDate || p.deadline) && (
                      <p className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{p.startDate || "—"} &rarr; {p.deadline || "—"}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Link
                    href={`/projects/${p.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <span>Project Details &amp; Hierarchy</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>

                  <div className="flex items-center gap-1.5">
                    {isManagerOrAdmin && (
                      <button
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Edit Project"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => setProjectToDelete(p)}
                        className="p-1.5 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create / Edit Project Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editing ? `Edit Project (${editing.projectKey})` : "Create New Project"}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSave} className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Project Name *</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Office Management System"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Project Code</label>
                      <input
                        type="text"
                        value={projectKey}
                        disabled={Boolean(editing && !isAdmin)}
                        onChange={(e) => setProjectKey(e.target.value)}
                        placeholder="Auto (PRJ-001)"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono uppercase"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Project Description</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm resize-none"
                    />
                  </div>

                  {/* Multi-Select Clients */}
                  <div className="space-y-2">
                    <label className="block font-semibold">
                      Select Clients (Multi-Select)
                    </label>
                    <MultiSelect
                      options={clients.map((c) => ({
                        value: c.id,
                        label: `${c.name} (${c.company})`,
                      }))}
                      value={selectedClientIds}
                      onChange={handleClientsChange}
                      placeholder="Search & select one or more clients..."
                      isSearch
                    />
                  </div>

                  {/* Client-Wise Module Assignment (Independent per selected Client) */}
                  {selectedClientIds.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-indigo-500" />
                          Client-Wise Module Assignment
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Select required modules per client
                        </span>
                      </div>

                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {selectedClientIds.map((rawCid) => {
                          const cid = String(rawCid);
                          const cName = clientNameMap.get(cid) || "Client";
                          const clientSpecificMods = clientModulesCache[cid] || [];
                          const seenModNames = new Set(
                            clientSpecificMods.map((m) => m.name.trim().toLowerCase())
                          );
                          const templateMods = allModules.filter((m) => {
                            const key = m.name.trim().toLowerCase();
                            if (seenModNames.has(key)) return false;
                            seenModNames.add(key);
                            return true;
                          });
                          const availableMods = [...clientSpecificMods, ...templateMods];
                          const selectedMods = selectedModulesByClient[cid] || [];
                          const isExpanded = !!expandedClientIds[cid];
                          const isManualOpen = !!showManualInputByClient[cid];

                          return (
                            <div
                              key={cid}
                              className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 transition-colors"
                            >
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() => toggleClientAccordion(cid)}
                                className="w-full flex items-center justify-between gap-2 p-3 text-left cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/50 rounded-lg transition-colors"
                              >
                                <span className="font-bold text-xs text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                                  <Briefcase className="w-3.5 h-3.5 shrink-0" />
                                  <span>{cName}</span>
                                </span>
                                <span className="flex items-center gap-2 shrink-0">
                                  <span className="text-[11px] text-slate-400">
                                    {selectedMods.length} / {availableMods.length} modules selected
                                  </span>
                                  <ChevronDown
                                    className={`w-4 h-4 text-slate-400 transition-transform duration-300 ease-in-out ${
                                      isExpanded ? "rotate-180" : ""
                                    }`}
                                  />
                                </span>
                              </button>

                              <div
                                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                                  isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                                }`}
                              >
                                <div className={isExpanded ? "overflow-visible" : "overflow-hidden"}>
                                  <div className="px-3 pb-3 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                                    {loadingClientModules[cid] ? (
                                      <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                        <span>Loading modules for {cName}...</span>
                                      </p>
                                    ) : availableMods.length > 0 ? (
                                      <MultiSelect
                                        options={availableMods.map((m) => ({
                                          value: String(m.id),
                                          label: m.moduleCode ? `${m.moduleCode} • ${m.name}` : m.name,
                                        }))}
                                        value={selectedMods}
                                        onChange={(vals) =>
                                          setSelectedModulesByClient((prev) => ({
                                            ...prev,
                                            [cid]: vals,
                                          }))
                                        }
                                        placeholder={`Select modules for ${cName}...`}
                                        isSearch
                                      />
                                    ) : (
                                      <p className="text-[11px] text-slate-400">
                                        No modules available yet. Click &quot;Add Module Manually&quot; below to create one.
                                      </p>
                                    )}

                                    {isAdmin && (
                                      <div>
                                        {!isManualOpen ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setShowManualInputByClient((prev) => ({
                                                ...prev,
                                                [cid]: true,
                                              }))
                                            }
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 cursor-pointer"
                                          >
                                            <Plus className="w-3 h-3" />
                                            <span>Add Module Manually</span>
                                          </button>
                                        ) : (
                                          <div className="flex items-center gap-2 pt-1">
                                            <input
                                              type="text"
                                              autoFocus
                                              placeholder={`Enter module name(s) for ${cName} (e.g. CRM, Dashboard)`}
                                              value={quickModuleInputByClient[cid] || ""}
                                              onChange={(e) =>
                                                setQuickModuleInputByClient((prev) => ({
                                                  ...prev,
                                                  [cid]: e.target.value,
                                                }))
                                              }
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  e.preventDefault();
                                                  handleQuickAddModules(cid, cName);
                                                }
                                              }}
                                              className="flex-1 px-2.5 py-1.5 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                                            />
                                            <button
                                              type="button"
                                              disabled={!!addingModulesForClient[cid]}
                                              onClick={() => handleQuickAddModules(cid, cName)}
                                              className="px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                                            >
                                              {addingModulesForClient[cid] ? (
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                              ) : (
                                                <Plus className="w-3 h-3" />
                                              )}
                                              <span>Add</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setShowManualInputByClient((prev) => ({
                                                  ...prev,
                                                  [cid]: false,
                                                }))
                                              }
                                              className="px-2 py-1.5 text-[11px] font-semibold rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Project Manager</label>
                      <SingleSelect
                        options={[
                          { value: "", label: "-- Select Manager --" },
                          ...managers.map((m) => ({
                            value: String(m.id),
                            label: `${m.name} (${m.role})`,
                          })),
                        ]}
                        value={managerId}
                        disabled={!isAdmin}
                        onChange={(val) => setManagerId(String(val))}
                        isSearch
                        placeholder="-- Select Manager --"
                        selectStyle="py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">Assigned Employees</label>
                      <MultiSelect
                        options={users.map((u) => ({ value: String(u.id), label: `${u.name} (${u.role})` }))}
                        value={teamMemberIds}
                        onChange={setTeamMemberIds}
                        placeholder="Select team members..."
                        isSearch
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Start Date</label>
                      <ThemedDatePicker value={startDate} onChange={(v) => setStartDate(v)} isClearable />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Deadline</label>
                      <ThemedDatePicker value={deadline} onChange={(v) => setDeadline(v)} isClearable />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Priority</label>
                      <SingleSelect
                        options={PRIORITY_LIST.map((p) => ({ value: p.value, label: p.label }))}
                        value={priority}
                        onChange={(val) => setPriority(String(val) as TaskPriority)}
                        isSearch
                        selectStyle="py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Project Status</label>
                      <SingleSelect
                        options={PROJECT_STATUS_LIST.map((s) => ({ value: s, label: s }))}
                        value={status}
                        onChange={(val) => setStatus(String(val) as ProjectStatus)}
                        isSearch
                        selectStyle="py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 shrink-0 text-xs">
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
                    <span>{editing ? "Save Project" : "Create Project"}</span>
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
