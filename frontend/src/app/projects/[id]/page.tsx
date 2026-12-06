"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { ProjectItem, TaskWithRelations, SafeUser } from "@/lib/types";
import { PROJECT_STATUS_STYLES } from "@/lib/constants";
import { StatusBadge } from "@/components/tasks/status-badge";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { TaskDetailDrawer } from "@/components/tasks/task-detail-drawer";
import SingleSelect from "@/components/ui/single-select";
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  FolderKanban,
  Layers,
  Loader2,
  Users,
} from "lucide-react";

interface HierarchicalModule {
  id: string;
  name: string;
  moduleCode?: string | null;
  description?: string | null;
  projectClientModuleId: string;
  assignedEmployees: SafeUser[];
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  progress: number;
}

interface HierarchicalClient {
  projectClientId: string;
  clientId: string;
  name: string;
  company?: string;
  modules: HierarchicalModule[];
}

interface ProjectOverview {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  onHoldTasks: number;
  overdueTasks: number;
  overallProgress: number;
}

export default function ProjectDetailsPage() {
  const params = useParams();
  const projectId = String(params?.id || "");
  const { error } = useToast();

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [clients, setClients] = useState<HierarchicalClient[]>([]);
  const [tasks, setTasks] = useState<TaskWithRelations[]>([]);
  const [overview, setOverview] = useState<ProjectOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedClientFilter, setSelectedClientFilter] = useState("ALL");
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);

  const loadDetails = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const projRes = await fetch(`/api/projects/${projectId}`);
      if (!projRes.ok) {
        const errData = await projRes.json();
        throw new Error(errData.error || "Failed to load project");
      }
      const data = await projRes.json();
      setProject(data.project);
      setClients(data.clients || []);
      setTasks(data.tasks || []);
      setOverview(data.overview || null);
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Could not load project");
    } finally {
      setLoading(false);
    }
  }, [projectId, error]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const filteredTasks =
    selectedClientFilter === "ALL"
      ? tasks
      : tasks.filter((t) => String(t.clientId || "") === selectedClientFilter);

  return (
    <AppShell>
      <div className="w-full space-y-6">
        <div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Projects</span>
          </Link>

          {loading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            </div>
          ) : !project ? (
            <div className="p-10 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
              Project not found or you do not have access.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Project Information */}
              <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                        {project.projectKey}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          PROJECT_STATUS_STYLES[project.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {project.status}
                      </span>
                      {project.priority && <PriorityBadge priority={project.priority} />}
                    </div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 flex items-center gap-2">
                      <FolderKanban className="w-5 h-5 text-blue-600" />
                      <span>{project.name}</span>
                    </h1>
                    {project.description && (
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {project.description}
                      </p>
                    )}
                  </div>

                  <Link
                    href={`/tasks?projectId=${project.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold self-start cursor-pointer"
                  >
                    <span>Open Task Board</span>
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div>
                      <span className="text-slate-400 block">Project Manager</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {project.manager?.name || "Unassigned"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div>
                      <span className="text-slate-400 block">Timeline</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {project.startDate || "—"} &rarr; {project.deadline || "—"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-blue-500 shrink-0" />
                    <div>
                      <span className="text-slate-400 block">Assigned Clients</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {clients.length} client{clients.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Project Overview */}
              {overview && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  {[
                    { label: "Total Tasks", val: overview.totalTasks, color: "text-slate-900 dark:text-slate-100" },
                    { label: "Completed", val: overview.completedTasks, color: "text-emerald-600 dark:text-emerald-400" },
                    { label: "Pending", val: overview.pendingTasks, color: "text-slate-600 dark:text-slate-300" },
                    { label: "In Progress", val: overview.inProgressTasks, color: "text-blue-600 dark:text-blue-400" },
                    { label: "On Hold", val: overview.onHoldTasks, color: "text-amber-600 dark:text-amber-400" },
                    { label: "Overdue", val: overview.overdueTasks, color: "text-rose-600 dark:text-rose-400" },
                    { label: "Progress", val: `${overview.overallProgress}%`, color: "text-indigo-600 dark:text-indigo-400" },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs text-center"
                    >
                      <span className="text-[11px] text-slate-500 block">{s.label}</span>
                      <span className={`text-lg font-bold font-mono ${s.color}`}>{s.val}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Hierarchical Assigned Clients & Modules */}
              <div className="space-y-4">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-blue-500" />
                  <span>Assigned Clients &amp; Modules ({clients.length})</span>
                </h2>

                {clients.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                    No clients assigned to this project yet. Edit the project to assign clients and modules.
                  </div>
                ) : (
                  clients.map((c) => (
                    <div
                      key={c.projectClientId}
                      className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 grid place-items-center font-bold text-xs shrink-0 leading-none tracking-tight select-none">
                            {c.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {c.name}
                            </h3>
                            {c.company && (
                              <p className="text-[11px] text-slate-500">{c.company}</p>
                            )}
                          </div>
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                          {c.modules.length} Module{c.modules.length === 1 ? "" : "s"}
                        </span>
                      </div>

                      {c.modules.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          No modules assigned for {c.name} in this project.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {c.modules.map((m) => (
                            <div
                              key={m.projectClientModuleId}
                              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                    <Layers className="w-3.5 h-3.5 text-indigo-500" />
                                    <span>{m.name}</span>
                                  </h4>
                                  {m.moduleCode && (
                                    <span className="font-mono text-[10px] text-slate-400">
                                      {m.moduleCode}
                                    </span>
                                  )}
                                </div>
                                {m.description && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                    {m.description}
                                  </p>
                                )}
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-slate-500">Progress</span>
                                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                    {m.progress}% ({m.completedTasks}/{m.totalTasks})
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-indigo-600 rounded-full"
                                    style={{ width: `${m.progress}%` }}
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-4 gap-1 text-center text-[10px]">
                                <div className="p-1.5 rounded bg-white dark:bg-slate-900">
                                  <span className="text-slate-400 block">Pending</span>
                                  <span className="font-bold">{m.pendingTasks}</span>
                                </div>
                                <div className="p-1.5 rounded bg-white dark:bg-slate-900">
                                  <span className="text-blue-500 block">Active</span>
                                  <span className="font-bold">{m.inProgressTasks}</span>
                                </div>
                                <div className="p-1.5 rounded bg-white dark:bg-slate-900">
                                  <span className="text-emerald-500 block">Done</span>
                                  <span className="font-bold">{m.completedTasks}</span>
                                </div>
                                <div className="p-1.5 rounded bg-white dark:bg-slate-900">
                                  <span className="text-rose-500 block">Overdue</span>
                                  <span className="font-bold">{m.overdueTasks}</span>
                                </div>
                              </div>

                              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                                Assigned:{" "}
                                <span className="font-semibold text-slate-700 dark:text-slate-300">
                                  {m.assignedEmployees.length > 0
                                    ? m.assignedEmployees.map((e) => e.name).join(", ")
                                    : "None"}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Project Task List */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Project Tasks ({filteredTasks.length})
                  </h2>
                  <div className="w-52">
                    <SingleSelect
                      options={[
                        { value: "ALL", label: "All Assigned Clients" },
                        ...clients.map((c) => ({ value: c.clientId, label: c.name })),
                      ]}
                      value={selectedClientFilter}
                      onChange={(val) => setSelectedClientFilter(String(val))}
                      isSearch
                      placeholder="All Assigned Clients"
                      selectStyle="py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2.5 px-4 font-semibold">Task</th>
                        <th className="py-2.5 px-4 font-semibold">Client</th>
                        <th className="py-2.5 px-4 font-semibold">Module</th>
                        <th className="py-2.5 px-4 font-semibold">Assignee</th>
                        <th className="py-2.5 px-4 font-semibold">Priority</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold">Due Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {filteredTasks.map((t) => (
                        <tr
                          key={t.id}
                          onClick={() => setDetailTaskId(t.id)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                        >
                          <td className="py-2.5 px-4">
                            <span className="font-mono font-bold text-blue-600 dark:text-blue-400 mr-1.5">
                              {t.taskKey}
                            </span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {t.title}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                            {t.client?.name || "—"}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                            {t.module?.name || "—"}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                            {t.assignee?.name || "Unassigned"}
                          </td>
                          <td className="py-2.5 px-4">
                            <PriorityBadge priority={t.priority as "LOW" | "MEDIUM" | "HIGH" | "URGENT"} />
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusBadge status={t.status} />
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-500">
                            {t.dueDate || "—"}
                          </td>
                        </tr>
                      ))}
                      {filteredTasks.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                            No tasks found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        <TaskDetailDrawer
          taskId={detailTaskId}
          isOpen={detailTaskId !== null}
          onClose={() => setDetailTaskId(null)}
          onEdit={() => {}}
          onDeleteSuccess={() => {
            setDetailTaskId(null);
            loadDetails();
          }}
          onTaskUpdated={loadDetails}
        />
      </div>
    </AppShell>
  );
}
