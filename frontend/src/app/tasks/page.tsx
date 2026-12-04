"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { TaskTable } from "@/components/tasks/task-table";
import { TaskKanban } from "@/components/tasks/task-kanban";
import { TaskModal } from "@/components/tasks/task-modal";
import { TaskDetailDrawer } from "@/components/tasks/task-detail-drawer";
import { TaskWithRelations, TaskStatus } from "@/lib/types";
import { Client, Module } from "@/db/schema";
import {
  DEPLOY_LIST,
  STATUS_LIST,
  TIME_PRESET_OPTIONS,
  isDoneStatus,
  isInProgressStatus,
} from "@/lib/constants";
import { formatMinutes, getTodayDateString } from "@/lib/utils";
import { ThemedDatePicker } from "@/components/ui/date-picker";
import SingleSelect from "@/components/ui/single-select";
import MultiSelect from "@/components/ui/multi-select";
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
} from "lucide-react";

import { Suspense } from "react";

function TasksPageContent() {
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") || "";

  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [tasks, setTasks] = useState<TaskWithRelations[]>([]);
  const [dailyTotals, setDailyTotals] = useState<Record<string, number>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters (MultiSelect arrays)
  const [search, setSearch] = useState(urlSearch);
  const [selectedClients, setSelectedClients] = useState<(string | number)[]>([]);
  const [selectedModules, setSelectedModules] = useState<(string | number)[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<(string | number)[]>([]);
  const [selectedDeploys, setSelectedDeploys] = useState<(string | number)[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Quick inline task add (sheet-style)
  const [quickDate, setQuickDate] = useState(getTodayDateString());
  const [quickTitle, setQuickTitle] = useState("");
  const [quickClientId, setQuickClientId] = useState("");
  const [quickModuleId, setQuickModuleId] = useState("");
  const [quickDeploy, setQuickDeploy] = useState("");
  const [quickStatus, setQuickStatus] = useState<TaskStatus>("Pending");
  const [quickMinutes, setQuickMinutes] = useState("0");
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  // Modals & Drawer
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialModalStatus, setInitialModalStatus] = useState<TaskStatus>("Pending");
  const [taskToEdit, setTaskToEdit] = useState<TaskWithRelations | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<TaskWithRelations | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);

  const { success, error } = useToast();

  // Load clients and modules once
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [cRes, mRes] = await Promise.all([
          fetch("/api/clients"),
          fetch("/api/modules"),
        ]);
        if (cRes.ok) {
          const c = await cRes.json();
          const loadedClients = c.clients || [];
          setClients(loadedClients);
          if (loadedClients.length > 0) {
            setQuickClientId(String(loadedClients[0].id));
          }
        }
        if (mRes.ok) {
          const m = await mRes.json();
          setModules(m.modules || []);
        }
      } catch {
        // ignore
      }
    };
    loadMetadata();
  }, []);

  // Fetch tasks with filters
  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (selectedClients.length > 0) params.set("clientId", selectedClients.join(","));
      if (selectedModules.length > 0) params.set("moduleId", selectedModules.join(","));
      if (selectedStatuses.length > 0) params.set("status", selectedStatuses.join(","));
      if (selectedDeploys.length > 0) params.set("deploy", selectedDeploys.join(","));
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
  }, [search, selectedClients, selectedModules, selectedStatuses, selectedDeploys, dateFrom, dateTo, error]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleQuickDatePreset = (preset: "today" | "yesterday" | "thisWeek" | "all") => {
    const now = new Date();
    const today = now.toISOString().split("T")[0];

    if (preset === "today") {
      setDateFrom(today);
      setDateTo(today);
    } else if (preset === "yesterday") {
      const y = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      setDateFrom(y);
      setDateTo(y);
    } else if (preset === "thisWeek") {
      const startOfWeek = new Date(now);
      const day = startOfWeek.getDay();
      const diffToMonday = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
      startOfWeek.setDate(diffToMonday);
      setDateFrom(startOfWeek.toISOString().split("T")[0]);
      setDateTo(today);
    } else {
      setDateFrom("");
      setDateTo("");
    }
  };

  const resetFilters = () => {
    setSearch("");
    setSelectedClients([]);
    setSelectedModules([]);
    setSelectedStatuses([]);
    setSelectedDeploys([]);
    setDateFrom("");
    setDateTo("");
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || !quickClientId) return;
    setQuickSubmitting(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quickTitle.trim(),
          clientId: /^\d+$/.test(quickClientId) ? parseInt(quickClientId, 10) : quickClientId,
          moduleId: quickModuleId ? (/^\d+$/.test(quickModuleId) ? parseInt(quickModuleId, 10) : quickModuleId) : null,
          date: quickDate || getTodayDateString(),
          status: quickStatus,
          deploy: quickDeploy || null,
          totalMinutes: parseInt(quickMinutes, 10) || 0,
          priority: "MEDIUM",
          issueType: "TASK",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add task");
      }
      setQuickTitle("");
      setQuickMinutes("0");
      success("Task Added", `Added ${data.task?.taskKey || "task"} to daily sheet`);
      fetchTasks();
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Could not add task");
    } finally {
      setQuickSubmitting(false);
    }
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
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
        );
        success("Status Updated", `Moved to ${newStatus}`);
      }
    } catch {
      error("Error", "Could not update status");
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

  const filteredModules = modules;

  const totalFilteredMinutes = tasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);
  const doneCount = tasks.filter((t) => isDoneStatus(t.status)).length;
  const inProgressCount = tasks.filter((t) => isInProgressStatus(t.status)).length;
  const completionPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const hasActiveFilters =
    search ||
    selectedClients.length > 0 ||
    selectedModules.length > 0 ||
    selectedStatuses.length > 0 ||
    selectedDeploys.length > 0 ||
    dateFrom ||
    dateTo;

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

          <div className="flex items-center gap-2.5">
            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-200 dark:bg-slate-800 p-1 rounded-lg border border-slate-300 dark:border-slate-700">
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
            </div>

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

        {/* Daily Progress & Sheet-Style Quick Add Row */}
        <div className="space-y-3">
          {/* Progress Summary */}
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-[220px] flex-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                Completion:
              </span>
              <div className="h-2 flex-1 max-w-xs bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                {doneCount}/{tasks.length} Completed ({completionPct}%)
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span>{inProgressCount} In Progress</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {formatMinutes(totalFilteredMinutes)} logged
              </span>
            </div>
          </div>

          {/* Quick Inline Task Create (Matches Sheet Columns) */}
          <form
            onSubmit={handleQuickAdd}
            className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center gap-2"
          >
            <div className="w-[155px]">
              <ThemedDatePicker
                value={quickDate}
                onChange={(val) => setQuickDate(val)}
                compact
                placeholder="Date"
              />
            </div>
            <div className="w-[140px]">
              <SingleSelect
                options={clients.map((c) => ({ value: String(c.id), label: c.name }))}
                value={quickClientId}
                onChange={(val) => setQuickClientId(String(val))}
                isSearch
                placeholder="Client"
              />
            </div>
            <div className="w-[150px]">
              <SingleSelect
                options={[
                  { value: "", label: "Module..." },
                  ...modules.map((m) => ({ value: String(m.id), label: m.name })),
                ]}
                value={quickModuleId}
                onChange={(val) => setQuickModuleId(String(val))}
                isSearch
                placeholder="Module..."
              />
            </div>
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Enter Task Description... (press Enter to add)"
              className="flex-1 min-w-[200px] px-3 py-1.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="w-[155px]">
              <SingleSelect
                options={[
                  { value: "", label: "Deploy..." },
                  ...DEPLOY_LIST.map((d) => ({ value: d, label: d })),
                ]}
                value={quickDeploy}
                onChange={(val) => setQuickDeploy(String(val))}
                placeholder="Deploy..."
              />
            </div>
            <div className="w-[170px]">
              <SingleSelect
                options={[...STATUS_LIST]}
                value={quickStatus}
                onChange={(val) => setQuickStatus(String(val) as TaskStatus)}
                placeholder="Status"
              />
            </div>
            <div className="w-[115px]">
              <SingleSelect
                options={TIME_PRESET_OPTIONS.map((opt) => ({
                  value: String(opt.minutes),
                  label: opt.label,
                }))}
                value={quickMinutes}
                onChange={(val) => setQuickMinutes(String(val))}
                placeholder="Time"
              />
            </div>
            <button
              type="submit"
              disabled={quickSubmitting || !quickTitle.trim() || !quickClientId}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {quickSubmitting ? "Adding..." : "Add Row"}
            </button>
          </form>
        </div>

        {/* Filter Bar */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* Search Input */}
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search key, title, notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Client Multi-Filter */}
            <div>
              <MultiSelect
                options={clients.map((c) => ({ value: c.id, label: c.name }))}
                value={selectedClients}
                onChange={setSelectedClients}
                placeholder="Clients"
                isSearch
              />
            </div>

            {/* Module Multi-Filter */}
            <div>
              <MultiSelect
                options={filteredModules.map((m) => ({ value: m.id, label: m.name }))}
                value={selectedModules}
                onChange={setSelectedModules}
                placeholder="Modules"
                isSearch
              />
            </div>

            {/* Status Multi-Filter */}
            <div>
              <MultiSelect
                options={[...STATUS_LIST]}
                value={selectedStatuses}
                onChange={setSelectedStatuses}
                placeholder="Statuses"
              />
            </div>

            {/* Deploy Multi-Filter */}
            <div>
              <MultiSelect
                options={[
                  { value: "NONE", label: "Not Set" },
                  ...DEPLOY_LIST.map((d) => ({ value: d, label: d })),
                ]}
                value={selectedDeploys}
                onChange={setSelectedDeploys}
                placeholder="Deploy"
              />
            </div>
          </div>

          {/* Quick Date Presets & Date range */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 font-medium mr-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Date:
              </span>
              <button
                onClick={() => handleQuickDatePreset("today")}
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                  dateFrom === getTodayDateString() && dateTo === getTodayDateString()
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                }`}
              >
                Today
              </button>
              <button
                onClick={() => handleQuickDatePreset("thisWeek")}
                className="px-2 py-1 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                This Week
              </button>
              <button
                onClick={() => handleQuickDatePreset("all")}
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                  !dateFrom && !dateTo
                    ? "bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-white"
                    : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400"
                }`}
              >
                All Dates
              </button>

              <div className="hidden sm:flex items-center gap-1.5 ml-2">
                <div className="w-[145px]">
                  <ThemedDatePicker
                    value={dateFrom}
                    onChange={(val) => setDateFrom(val)}
                    compact
                    isClearable
                    placeholder="From"
                  />
                </div>
                <span className="text-slate-400">-</span>
                <div className="w-[145px]">
                  <ThemedDatePicker
                    value={dateTo}
                    onChange={(val) => setDateTo(val)}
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
