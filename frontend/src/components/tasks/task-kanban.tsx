"use client";

import React, { useState } from "react";
import {
  Clock,
  Briefcase,
  Layers,
  CircleDot,
  CheckCircle2,
  AlertOctagon,
  PauseCircle,
  Plus,
} from "lucide-react";
import { TaskWithRelations, TaskStatus } from "@/lib/types";
import { PriorityBadge } from "./priority-badge";
import { IssueTypeBadge } from "./issue-type-badge";
import { formatMinutes } from "@/lib/utils";

interface TaskKanbanProps {
  tasks: TaskWithRelations[];
  onTaskClick: (task: TaskWithRelations) => void;
  onStatusChange: (taskId: number | string, newStatus: TaskStatus) => void;
  onOpenCreateWithStatus?: (status: TaskStatus) => void;
  onTimerToggled: () => void;
}

interface ColumnDef {
  status: TaskStatus;
  matchStatuses: string[];
  title: string;
  icon: React.ElementType;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
}

const COLUMNS: ColumnDef[] = [
  {
    status: "Pending",
    matchStatuses: ["Pending"],
    title: "Pending",
    icon: CircleDot,
    accentColor: "border-slate-300 dark:border-slate-700",
    badgeBg: "bg-slate-200 dark:bg-slate-700",
    badgeText: "text-slate-700 dark:text-slate-300",
  },
  {
    status: "In Progress",
    matchStatuses: ["In Progress", "In Progress Previous Day Task"],
    title: "In Progress",
    icon: Clock,
    accentColor: "border-blue-400 dark:border-blue-600",
    badgeBg: "bg-blue-100 dark:bg-blue-900/60",
    badgeText: "text-blue-700 dark:text-blue-300",
  },
  {
    status: "On Hold",
    matchStatuses: ["On Hold", "BE Changes Needed", "Server Changes Needed"],
    title: "Hold / Changes",
    icon: AlertOctagon,
    accentColor: "border-amber-400 dark:border-amber-600",
    badgeBg: "bg-amber-100 dark:bg-amber-900/60",
    badgeText: "text-amber-700 dark:text-amber-300",
  },
  {
    status: "On Next Day",
    matchStatuses: ["On Next Day", "Cancelled"],
    title: "Next Day / Cancelled",
    icon: PauseCircle,
    accentColor: "border-indigo-400 dark:border-indigo-600",
    badgeBg: "bg-indigo-100 dark:bg-indigo-900/60",
    badgeText: "text-indigo-700 dark:text-indigo-300",
  },
  {
    status: "Completed",
    matchStatuses: ["Completed", "Completed Previous Day Task"],
    title: "Completed",
    icon: CheckCircle2,
    accentColor: "border-emerald-400 dark:border-emerald-600",
    badgeBg: "bg-emerald-100 dark:bg-emerald-900/60",
    badgeText: "text-emerald-700 dark:text-emerald-300",
  },
];

export function TaskKanban({
  tasks,
  onTaskClick,
  onStatusChange,
  onOpenCreateWithStatus,
  onTimerToggled,
}: TaskKanbanProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const handleDragStart = (e: React.DragEvent, taskId: number) => {
    e.dataTransfer.setData("text/plain", String(taskId));
    setDraggedTaskId(taskId);
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    const taskIdStr = e.dataTransfer.getData("text/plain");
    if (taskIdStr) {
      const taskId = /^\d+$/.test(taskIdStr) ? parseInt(taskIdStr, 10) : taskIdStr;
      onStatusChange(taskId, targetStatus);
    }
    setDraggedTaskId(null);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-start overflow-x-auto pb-4">
      {COLUMNS.map((col) => {
        const Icon = col.icon;
        const columnTasks = tasks.filter((t) => col.matchStatuses.includes(t.status));
        const columnMinutes = columnTasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);
        const isTarget = dragOverColumn === col.status;

        return (
          <div
            key={col.status}
            onDragOver={(e) => handleDragOver(e, col.status)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, col.status)}
            className={`flex flex-col bg-slate-100/70 dark:bg-slate-800/40 rounded-xl p-3 border-2 transition-all min-h-[500px] ${
              isTarget
                ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/20 shadow-md ring-2 ring-blue-500/20"
                : "border-slate-200/80 dark:border-slate-800/80"
            }`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-slate-500" />
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide uppercase">
                  {col.title}
                </h3>
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${col.badgeBg} ${col.badgeText}`}
                >
                  {columnTasks.length}
                </span>
              </div>

              {/* Column Total Time */}
              <span
                className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400"
                title="Total time for this column"
              >
                {formatMinutes(columnMinutes)}
              </span>
            </div>

            {/* Quick Add Card button in column */}
            {onOpenCreateWithStatus && (
              <button
                onClick={() => onOpenCreateWithStatus(col.status)}
                className="w-full mb-2.5 py-1.5 px-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 hover:text-slate-800 hover:border-slate-400 dark:hover:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors group cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                <span>Create in {col.title}</span>
              </button>
            )}

            {/* Cards Container */}
            <div className="space-y-2.5 flex-1 overflow-y-auto">
              {columnTasks.map((task) => {
                const isDragging = draggedTaskId === task.id;

                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onClick={() => onTaskClick(task)}
                    className={`bg-white dark:bg-slate-900 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-blue-400 dark:hover:border-blue-600 transition-all cursor-grab active:cursor-grabbing group ${
                      isDragging ? "opacity-40 scale-95" : ""
                    }`}
                  >
                    {/* Top Row: Issue Type, Task Key, Story Points & Priority */}
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <IssueTypeBadge issueType={task.issueType} />
                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                          {task.taskKey}
                        </span>
                        {task.storyPoints ? (
                          <span className="text-[10px] font-mono font-semibold px-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {task.storyPoints}p
                          </span>
                        ) : null}
                        {task.deploy && (
                        <span className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                          {task.deploy}
                        </span>
                      )}
                    </div>
                      <PriorityBadge priority={task.priority} showText={false} />
                      {task.deploy && (
                        <span className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                          {task.deploy}
                        </span>
                      )}
                    </div>

                    {/* Task Title */}
                    <h4 className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2 mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {task.title}
                    </h4>

                    {/* Client & Module Tag */}
                    <div className="flex flex-wrap items-center gap-1.5 mb-3">
                      {task.client && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 max-w-[130px] truncate"
                          title={task.client.name}
                        >
                          <Briefcase className="w-2.5 h-2.5 text-blue-500 shrink-0" />
                          <span className="truncate">{task.client.name}</span>
                        </span>
                      )}

                      {task.module && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 max-w-[120px] truncate"
                          title={task.module.name}
                        >
                          <Layers className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                          <span className="truncate">{task.module.name}</span>
                        </span>
                      )}
                      {task.deploy && (
                        <span className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                          {task.deploy}
                        </span>
                      )}
                    </div>

                    {/* Bottom Row: Total Time & Timer Button */}
                    <div
                      className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2 text-slate-500 font-mono text-[11px]">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {formatMinutes(task.totalMinutes)}
                          </span>
                        </span>
                        {task.assignee && (
                          <span
                            title={`Assigned to ${task.assignee.name}`}
                            className="w-5 h-5 rounded-full bg-blue-600 text-white text-[9px] font-sans font-bold flex items-center justify-center"
                          >
                            {task.assignee.name
                              .split(" ")
                              .map((p) => p[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {columnTasks.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800/80 rounded-lg">
                  No tasks in {col.title}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
