"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { TaskTable } from "@/components/tasks/task-table";
import {
  TaskKanban,
  BoardViewSettings,
  DEFAULT_BOARD_SETTINGS,
} from "@/components/tasks/task-kanban";
import { TaskModal } from "@/components/tasks/task-modal";
import { TaskDetailDrawer } from "@/components/tasks/task-detail-drawer";
import { TaskWithRelations, TaskStatus, ProjectItem, SafeUser, ModuleWithStats } from "@/lib/types";
import { Client } from "@/db/schema";
import {
  STATUS_LIST,
  PRIORITY_LIST,
} from "@/lib/constants";
import {
  formatMinutes,
  getDateRangeForPreset,
  DatePreset,
} from "@/lib/utils";
import { ThemedDatePicker } from "@/components/ui/date-picker";
import MultiSelect from "@/components/ui/multi-select";
import SingleSelect from "@/components/ui/single-select";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { useToast } from "@/components/ui/toast";
import {
  KanbanSquare,
  Table as TableIcon,
  Plus,
  Filter,
  X,
  Search,
  Clock,
  RotateCcw,
  Calendar,
  Layers,
  Briefcase,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";

import { Suspense } from "react";

function TasksPageContent() {
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") || "";
  const urlProjectId = searchParams.get("projectId") || "";

  const [viewMode, setViewMode] = useState<"table" | "kanban">("kanban");
  const [tasks, setTasks] = useState<TaskWithRelations[]>([]);
  const [dailyTotals, setDailyTotals] = useState<Record<string, number>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [projectClients, setProjectClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [modules, setModules] = useState<ModuleWithStats[]>([]);
  const [projectClientModules, setProjectClientModules] = useState<ModuleWithStats[] | null>(null);
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | number | null>(null);

  // Filters
  const [search, setSearch] = useState(urlSearch);
  const [selectedProjectId, setSelectedProjectId] = useState(urlProjectId);
  const [selectedClients, setSelectedClients] = useState<(string | number)[]>([]);
  const [selectedModules, setSelectedModules] = useState<(string | number)[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<(string | number)[]>([]);
  const [selectedPriority, setSelectedPriority] = useState("ALL");
  const [selectedAssigneeId, setSelectedAssigneeId] = useState("ALL");
  const [dueDateFilter, setDueDateFilter] = useState("ALL");
  const [activePreset, setActivePreset] = useState<DatePreset | "custom">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Board View Settings (persisted in localStorage)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [boardSettings, setBoardSettings] = useState<BoardViewSettings>(DEFAULT_BOARD_SETTINGS);

  // Modals & Drawer
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialModalStatus, setInitialModalStatus] = useState<TaskStatus>("Pending");
  const [taskToEdit, setTaskToEdit] = useState<TaskWithRelations | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<TaskWithRelations | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);

  const { success, error } = useToast();

  // Load persisted board view settings
  useEffect(() => {
    try {
      const saved = localStorage.getItem("flowboard_view_settings");
      if (saved) {
        setBoardSettings({ ...DEFAULT_BOARD_SETTINGS, ...JSON.parse(saved) });
      }
    } catch {
      // ignore
    }
  }, []);

  const updateBoardSetting = <K extends keyof BoardViewSettings>(key: K, val: BoardViewSettings[K]) => {
    setBoardSettings((prev) => {
      const next = { ...prev, [key]: val };
      try {
        localStorage.setItem("flowboard_view_settings", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Load projects, clients, modules, and users once
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [pRes, cRes, mRes, uRes] = await Promise.all([
          fetch("/api/projects"),
          fetch("/api/clients"),
          fetch("/api/modules"),
          fetch("/api/users"),
        ]);
        if (pRes.ok) {
          const p = await pRes.json();
          setProjects(p.projects || []);
        }
        if (cRes.ok) {
          const c = await cRes.json();
          setClients(c.clients || []);
        }
        if (mRes.ok) {
          const m = await mRes.json();
          setModules(m.modules || []);
        }
        if (uRes.ok) {
          const u = await uRes.json();
          setUsers(u.users || []);
        }
      } catch {
        // ignore
      }
    };
    loadMetadata();
  }, []);

  // Dependent Filter: Project -> Clients
  useEffect(() => {
    if (!selectedProjectId) {
      setProjectClients([]);
      return;
    }
    let active = true;
    fetch(`/api/projects/${selectedProjectId}/clients`)
      .then((r) => (r.ok ? r.json() : { clients: [] }))
      .then((d) => {
        if (active) setProjectClients(d.clients || []);
      })
      .catch(() => {
        if (active) setProjectClients([]);
      });
    return () => {
      active = false;
    };
  }, [selectedProjectId]);

  // Dependent Filter: Project + Client -> Modules
  useEffect(() => {
    if (!selectedProjectId || selectedClients.length !== 1) {
      setProjectClientModules(null);
      return;
    }
    let active = true;
    fetch(`/api/projects/${selectedProjectId}/clients/${selectedClients[0]}/modules`)
      .then((r) => (r.ok ? r.json() : { modules: [] }))
      .then((d) => {
        if (active) setProjectClientModules(d.modules || []);
      })
      .catch(() => {
        if (active) setProjectClientModules([]);
      });
    return () => {
      active = false;
    };
  }, [selectedProjectId, selectedClients]);

  // Fetch tasks with filters
  const fetchTasks = useCallback(async () => {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      error("Invalid Date Range", "Start date cannot be after end date.");
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (selectedProjectId) params.set("projectId", selectedProjectId);
      if (selectedClients.length > 0) params.set("clientId", selectedClients.join(","));
      if (selectedModules.length > 0) params.set("moduleId", selectedModules.join(","));
      if (selectedStatuses.length > 0) params.set("status", selectedStatuses.join(","));
      if (selectedPriority !== "ALL") params.set("priority", selectedPriority);
      if (selectedAssigneeId !== "ALL") params.set("assigneeId", selectedAssigneeId);
      if (dueDateFilter !== "ALL") params.set("dueDateFilter", dueDateFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const res = await fetch(`/api/tasks?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks || []);
        setDailyTotals(data.dailyTotals || {});
      }
    } catch {
      error("Error", "Failed to fetch tasks");
    } finally {
      setLoading(false);
    }
  }, [search, selectedProjectId, selectedClients, selectedModules, selectedStatuses, selectedPriority, selectedAssigneeId, dueDateFilter, dateFrom, dateTo, error]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleQuickDatePreset = (preset: DatePreset) => {
    const range = getDateRangeForPreset(preset);
    setActivePreset(preset);
    setDateFrom(range.from);
    setDateTo(range.to);
  };

  const resetFilters = () => {
    setSearch("");
    setSelectedProjectId("");
    setSelectedClients([]);
    setSelectedModules([]);
    setSelectedStatuses([]);
    setSelectedPriority("ALL");
    setSelectedAssigneeId("ALL");
    setDueDateFilter("ALL");
    setActivePreset("all");
    setDateFrom("");
    setDateTo("");
  };

  const handleQuickFieldUpdate = async (
    taskId: number,
    updates: Partial<{
      clientId: number | string;
      moduleId: number | string | null;
      deploy: string | null;
      status: TaskStatus;
      totalMinutes: number;
    }>
  ) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        success("Updated", "Task row updated");
        fetchTasks();
      } else {
        error("Error", "Could not update task");
      }
    } catch {
      error("Error", "Could not update task");
    }
  };

  const handleStatusChange = async (taskId: number | string, newStatus: TaskStatus) => {
    setUpdatingTaskId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setTasks((prev) =>
          prev.map((t) =>
            String(t.id) === String(taskId)
              ? {
                  ...t,
                  status: newStatus,
                  completionPercentage:
                    data.task?.completionPercentage ?? (newStatus === "Completed" ? 100 : t.completionPercentage),
                  completedAt: data.task?.completedAt ?? t.completedAt,
                }
              : t
          )
        );
        success("Status Updated", `Moved to ${newStatus}`);
      } else {
        error("Status Update Failed", data.error || "Could not update task status");
      }
    } catch {
      error("Error", "Could not update status");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleDeleteTask = (task: TaskWithRelations) => {
    setTaskToDelete(task);
  };

  const confirmDeleteTask = async () => {
    if (!taskToDelete) return;
    setDeletingTask(true);
    try {
      const res = await fetch(`/api/tasks/${taskToDelete.id}`, { method: "DELETE" });
      if (res.ok) {
        success("Deleted", `Task ${taskToDelete.taskKey} removed.`);
        setTaskToDelete(null);
        fetchTasks();
      } else {
        error("Error", "Failed to delete task");
      }
    } catch {
      error("Error", "Failed to delete task");
    } finally {
      setDeletingTask(false);
    }
  };

  const availableClients = selectedProjectId ? projectClients : clients;

  const filteredModules = (() => {
    if (projectClientModules !== null) return projectClientModules;
    if (selectedProjectId) {
      const proj = projects.find((p) => String(p.id) === String(selectedProjectId));
      if (proj?.clients && proj.clients.length > 0) {
        const modMap = new Map<string, ModuleWithStats>();
        proj.clients.forEach((ca) => {
          (ca.modules || []).forEach((m) => {
            if (!modMap.has(String(m.id))) modMap.set(String(m.id), m);
          });
        });
        return Array.from(modMap.values());
      }
    }
    if (selectedClients.length > 0) {
      const cSet = new Set(selectedClients.map(String));
      return modules.filter((m) => {
        const mCids = m.clientIds && m.clientIds.length > 0 ? m.clientIds.map(String) : m.clientId ? [String(m.clientId)] : [];
        return mCids.some((id) => cSet.has(id));
      });
    }
    return modules;
  })();

  const totalFilteredMinutes = tasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);

  const hasActiveFilters = Boolean(
    search ||
      selectedProjectId ||
      selectedClients.length > 0 ||
      selectedModules.length > 0 ||
      selectedStatuses.length > 0 ||
      selectedPriority !== "ALL" ||
      selectedAssigneeId !== "ALL" ||
      dueDateFilter !== "ALL" ||
      dateFrom ||
      dateTo
  );

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Daily Tasks
              </h1>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Manage sprint backlog, track active hours, and switch between Table and Kanban views.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-200 dark:bg-slate-800 p-1 rounded-lg border border-slate-300 dark:border-slate-700">
              <button
                onClick={() => setViewMode("kanban")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  viewMode === "kanban"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <KanbanSquare className="w-3.5 h-3.5" />
                <span>Board</span>
              </button>
              <button
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  viewMode === "table"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
            </div>

            {/* Refresh Board Button */}
            <button
              type="button"
              onClick={fetchTasks}
              disabled={loading}
              title="Refresh Board"
              className="p-2 inline-flex items-center justify-center shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {/* Board View Settings */}
            {viewMode === "kanban" && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen((v) => !v)}
                  title="Board View Settings"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">View</span>
                </button>

                {isSettingsOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3.5 z-40 text-xs space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        Board View Settings
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsSettingsOpen(false)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {(
                      [
                        ["showTaskId", "Show Task IDs"],
                        ["showProject", "Show Project Details"],
                        ["showClientModule", "Show Client & Module"],
                        ["showAssignee", "Show Assignee"],
                        ["showDueDate", "Show Due Dates"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center justify-between cursor-pointer">
                        <span className="text-slate-600 dark:text-slate-300">{label}</span>
                        <input
                          type="checkbox"
                          checked={boardSettings[key]}
                          onChange={(e) => updateBoardSetting(key, e.target.checked)}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                      </label>
                    ))}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                        Card Density
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(["comfortable", "compact"] as const).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => updateBoardSetting("density", d)}
                            className={`py-1 rounded-md text-[11px] font-semibold capitalize cursor-pointer border ${
                              boardSettings.density === d
                                ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700"
                                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Add Task Button */}
            <button
              onClick={() => {
                setTaskToEdit(null);
                setInitialModalStatus("Pending");
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {/* Search Input */}
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search key, title, notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Project Filter */}
            <div>
              <SingleSelect
                options={[
                  { value: "", label: "All Projects" },
                  ...projects.map((p) => ({
                    value: p.id,
                    label: `${p.projectKey} • ${p.name}`,
                  })),
                ]}
                value={selectedProjectId}
                onChange={(val) => {
                  setSelectedProjectId(String(val));
                  setSelectedClients([]);
                  setSelectedModules([]);
                }}
                isSearch
                placeholder="All Projects"
                selectStyle="py-1.5 text-xs"
              />
            </div>

            {/* Client Multi-Filter (Project-scoped) */}
            <div>
              <MultiSelect
                options={availableClients.map((c) => ({ value: String(c.id), label: c.name }))}
                value={selectedClients}
                onChange={(vals) => {
                  setSelectedClients(vals);
                  setSelectedModules([]);
                }}
                placeholder={selectedProjectId ? "Project Clients" : "Clients"}
                isSearch
              />
            </div>

            {/* Module Multi-Filter (Project/Client-scoped) */}
            <div>
              <MultiSelect
                options={filteredModules.map((m) => ({ value: String(m.id), label: m.name }))}
                value={selectedModules}
                onChange={setSelectedModules}
                placeholder={selectedProjectId || selectedClients.length > 0 ? "Scoped Modules" : "Modules"}
                isSearch
              />
            </div>

            {/* Assigned Employee Filter */}
            <div>
              <SingleSelect
                options={[
                  { value: "ALL", label: "All Employees" },
                  { value: "UNASSIGNED", label: "Unassigned" },
                  ...users.map((u) => ({ value: String(u.id), label: u.name })),
                ]}
                value={selectedAssigneeId}
                onChange={(val) => setSelectedAssigneeId(String(val))}
                isSearch
                placeholder="All Employees"
                selectStyle="py-1.5 text-xs"
              />
            </div>

            {/* Priority Filter */}
            <div>
              <SingleSelect
                options={[
                  { value: "ALL", label: "All Priorities" },
                  ...PRIORITY_LIST.map((p) => ({ value: p.value, label: p.label })),
                ]}
                value={selectedPriority}
                onChange={(val) => setSelectedPriority(String(val))}
                isSearch
                placeholder="All Priorities"
                selectStyle="py-1.5 text-xs"
              />
            </div>

            {/* Due Date Filter */}
            <div>
              <SingleSelect
                options={[
                  { value: "ALL", label: "All Due Dates" },
                  { value: "OVERDUE", label: "Overdue" },
                  { value: "TODAY", label: "Due Today" },
                  { value: "UPCOMING", label: "Upcoming" },
                  { value: "NO_DUE_DATE", label: "No Due Date" },
                ]}
                value={dueDateFilter}
                onChange={(val) => setDueDateFilter(String(val))}
                isSearch
                placeholder="All Due Dates"
                selectStyle="py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Dynamic Date Presets & Date range */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 font-medium mr-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Date:
              </span>
              {(
                [
                  { id: "today", label: "Today" },
                  { id: "yesterday", label: "Yesterday" },
                  { id: "thisWeek", label: "This Week" },
                  { id: "lastWeek", label: "Last Week" },
                  { id: "thisMonth", label: "This Month" },
                  { id: "lastMonth", label: "Last Month" },
                  { id: "thisYear", label: "This Year" },
                  { id: "all", label: "All Dates" },
                ] as { id: DatePreset; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleQuickDatePreset(p.id)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    activePreset === p.id
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {p.label}
                </button>
              ))}

              <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto sm:ml-2 mt-1 sm:mt-0">
                <div className="flex-1 min-w-[130px] sm:flex-none sm:w-[145px]">
                  <ThemedDatePicker
                    value={dateFrom}
                    onChange={(val) => {
                      setActivePreset("custom");
                      setDateFrom(val);
                    }}
                    compact
                    isClearable
                    placeholder="From"
                  />
                </div>
                <span className="text-slate-400">-</span>
                <div className="flex-1 min-w-[130px] sm:flex-none sm:w-[145px]">
                  <ThemedDatePicker
                    value={dateTo}
                    onChange={(val) => {
                      setActivePreset("custom");
                      setDateTo(val);
                    }}
                    compact
                    isClearable
                    placeholder="To"
                  />
                </div>
              </div>

              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="ml-2 flex items-center gap-1 text-[11px] text-rose-600 dark:text-rose-400 hover:underline font-semibold"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear Filters</span>
                </button>
              )}
            </div>

            {/* Total Duration Stat Pill */}
            <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/60 text-blue-800 dark:text-blue-300 px-3 py-1 rounded-lg text-xs font-mono font-bold">
              <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Filtered Time: {formatMinutes(totalFilteredMinutes)}</span>
            </div>
          </div>
        </div>

        {/* Main Content: Table or Kanban */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-xs text-slate-400">Loading tasks...</p>
          </div>
        ) : viewMode === "table" ? (
          <TaskTable
            tasks={tasks}
            clients={clients}
            modules={modules}
            dailyTotals={dailyTotals}
            onTaskClick={(task) => setDetailTaskId(task.id)}
            onEditTask={(task) => {
              setTaskToEdit(task);
              setIsModalOpen(true);
            }}
            onDeleteTask={handleDeleteTask}
            onQuickFieldUpdate={handleQuickFieldUpdate}
            onTimerToggled={fetchTasks}
          />
        ) : (
          <TaskKanban
            tasks={tasks}
            onTaskClick={(task) => setDetailTaskId(task.id)}
            onStatusChange={handleStatusChange}
            onOpenCreateWithStatus={(st) => {
              setTaskToEdit(null);
              setInitialModalStatus(st);
              setIsModalOpen(true);
            }}
            onTimerToggled={fetchTasks}
            viewSettings={boardSettings}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetFilters}
            updatingTaskId={updatingTaskId}
          />
        )}

        {/* Task Modal for Add/Edit */}
        <TaskModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setTaskToEdit(null);
          }}
          onSuccess={fetchTasks}
          taskToEdit={taskToEdit}
          initialStatus={initialModalStatus}
        />

        {/* Task Detail Drawer */}
        <TaskDetailDrawer
          taskId={detailTaskId}
          isOpen={detailTaskId !== null}
          onClose={() => setDetailTaskId(null)}
          onEdit={(task) => {
            setTaskToEdit(task);
            setIsModalOpen(true);
          }}
          onDeleteSuccess={() => {
            setDetailTaskId(null);
            fetchTasks();
          }}
          onTaskUpdated={fetchTasks}
        />

        {/* Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={taskToDelete !== null}
          onClose={() => setTaskToDelete(null)}
          onConfirm={confirmDeleteTask}
          title={`Delete ${taskToDelete?.taskKey || "Task"}`}
          description={`Are you sure you want to delete "${taskToDelete?.title || ""}"? This action cannot be undone.`}
          confirmText="Delete Task"
          variant="danger"
          loading={deletingTask}
        />
      </div>
    </AppShell>
  );
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <TasksPageContent />
    </Suspense>
  );
}
