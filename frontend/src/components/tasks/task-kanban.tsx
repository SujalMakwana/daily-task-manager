"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Clock,
  Briefcase,
  Layers,
  CircleDot,
  CheckCircle2,
  PauseCircle,
  XCircle,
  Plus,
  MoreHorizontal,
  FolderKanban,
  Calendar,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Loader2,
  ArrowUpDown,
} from "lucide-react";
import { TaskWithRelations, TaskStatus } from "@/lib/types";
import { STATUS_LIST } from "@/lib/constants";
import { PriorityBadge } from "./priority-badge";
import { formatMinutes } from "@/lib/utils";

export interface BoardViewSettings {
  showTaskId: boolean;
  showProject: boolean;
  showClientModule: boolean;
  showAssignee: boolean;
  showDueDate: boolean;
  density: "comfortable" | "compact";
}

export const DEFAULT_BOARD_SETTINGS: BoardViewSettings = {
  showTaskId: true,
  showProject: true,
  showClientModule: true,
  showAssignee: true,
  showDueDate: true,
  density: "comfortable",
};

interface TaskKanbanProps {
  tasks: TaskWithRelations[];
  onTaskClick: (task: TaskWithRelations) => void;
  onStatusChange: (taskId: number | string, newStatus: TaskStatus) => Promise<void> | void;
  onOpenCreateWithStatus?: (status: TaskStatus) => void;
  onTimerToggled?: () => void;
  viewSettings?: BoardViewSettings;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  updatingTaskId?: string | number | null;
}

interface ColumnDef {
  status: TaskStatus;
  title: string;
  icon: React.ElementType;
  stripeClass: string;
  iconClass: string;
  badgeClass: string;
  dropBorderClass: string;
  pulseDot?: boolean;
}

const COLUMNS: ColumnDef[] = [
  {
    status: "Pending",
    title: "Pending",
    icon: CircleDot,
    stripeClass: "bg-slate-400 dark:bg-slate-500",
    iconClass: "text-slate-500 dark:text-slate-400",
    badgeClass: "bg-slate-200/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
    dropBorderClass: "border-slate-400 bg-slate-100/80 dark:bg-slate-800/70",
  },
  {
    status: "In Progress",
    title: "In Progress",
    icon: Clock,
    stripeClass: "bg-indigo-500",
    iconClass: "text-indigo-600 dark:text-indigo-400",
    badgeClass: "bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300",
    dropBorderClass: "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30",
    pulseDot: true,
  },
  {
    status: "On Hold",
    title: "On Hold",
    icon: PauseCircle,
    stripeClass: "bg-amber-500",
    iconClass: "text-amber-600 dark:text-amber-400",
    badgeClass: "bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300",
    dropBorderClass: "border-amber-500 bg-amber-50/50 dark:bg-amber-950/30",
  },
  {
    status: "Completed",
    title: "Completed",
    icon: CheckCircle2,
    stripeClass: "bg-emerald-500",
    iconClass: "text-emerald-600 dark:text-emerald-400",
    badgeClass: "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300",
    dropBorderClass: "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30",
  },
  {
    status: "Cancelled",
    title: "Cancelled",
    icon: XCircle,
    stripeClass: "bg-rose-400 dark:bg-rose-500",
    iconClass: "text-rose-500 dark:text-rose-400",
    badgeClass: "bg-rose-100/80 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300",
    dropBorderClass: "border-rose-400 bg-rose-50/40 dark:bg-rose-950/20",
  },
];

const PRIORITY_WEIGHT: Record<string, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

function formatDisplayDate(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function TaskKanban({
  tasks,
  onTaskClick,
  onStatusChange,
  onOpenCreateWithStatus,
  viewSettings = DEFAULT_BOARD_SETTINGS,
  hasActiveFilters = false,
  onResetFilters,
  updatingTaskId = null,
}: TaskKanbanProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [openMenuCol, setOpenMenuCol] = useState<TaskStatus | null>(null);
  const [columnSort, setColumnSort] = useState<Record<string, "default" | "priority" | "dueDate">>({});

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const targetScrollLeftRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const panStateRef = useRef<{ isPanning: boolean; startX: number; scrollLeft: number }>({
    isPanning: false,
    startX: 0,
    scrollLeft: 0,
  });
  const [isPanning, setIsPanning] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const today = new Date().toISOString().split("T")[0];
  const isCompact = viewSettings.density === "compact";

  const updateScrollIndicators = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateScrollIndicators();
    const el = scrollContainerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollIndicators);
    ro.observe(el);
    window.addEventListener("resize", updateScrollIndicators);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScrollIndicators);
    };
  }, [updateScrollIndicators, tasks.length]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuCol(null);
    if (openMenuCol) {
      document.addEventListener("click", closeMenu);
      return () => document.removeEventListener("click", closeMenu);
    }
  }, [openMenuCol]);

  const scrollToColumn = (status: TaskStatus) => {
    const colEl = columnRefs.current[status];
    if (colEl) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      targetScrollLeftRef.current = null;
      colEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  };

  // Silky-smooth 60fps+ rAF momentum horizontal scrolling on mouse wheel
  useEffect(() => {
    const boardEl = scrollContainerRef.current;
    if (!boardEl) return;

    const animateScroll = () => {
      if (!boardEl || targetScrollLeftRef.current === null) {
        rafIdRef.current = null;
        return;
      }
      const current = boardEl.scrollLeft;
      const target = targetScrollLeftRef.current;
      const diff = target - current;

      if (Math.abs(diff) < 0.5) {
        boardEl.scrollLeft = target;
        targetScrollLeftRef.current = null;
        rafIdRef.current = null;
        return;
      }

      boardEl.scrollLeft = current + diff * 0.18;
      rafIdRef.current = requestAnimationFrame(animateScroll);
    };

    const handleWheel = (e: WheelEvent) => {
      if (boardEl.scrollWidth <= boardEl.clientWidth) return;

      const target = e.target as HTMLElement | null;
      const colList = target?.closest('[data-column-scroll="true"]') as HTMLElement | null;
      if (
        Math.abs(e.deltaY) > Math.abs(e.deltaX) &&
        colList &&
        colList.scrollHeight > colList.clientHeight + 2
      ) {
        const atTop = colList.scrollTop <= 1;
        const atBottom = colList.scrollTop + colList.clientHeight >= colList.scrollHeight - 1;
        if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) {
          return; // Let the column scroll vertically
        }
      }

      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta === 0) return;

      e.preventDefault();
      const maxScroll = boardEl.scrollWidth - boardEl.clientWidth;
      const base = targetScrollLeftRef.current ?? boardEl.scrollLeft;
      targetScrollLeftRef.current = Math.max(0, Math.min(maxScroll, base + delta));

      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(animateScroll);
      }
    };

    boardEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      boardEl.removeEventListener("wheel", handleWheel);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [tasks.length]);

  // Mouse click-and-drag horizontal panning on empty board/column space
  const handleBoardMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[draggable="true"], button, select, input, textarea, a')) return;
    const boardEl = scrollContainerRef.current;
    if (!boardEl || boardEl.scrollWidth <= boardEl.clientWidth) return;

    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    targetScrollLeftRef.current = null;

    panStateRef.current = {
      isPanning: true,
      startX: e.pageX - boardEl.offsetLeft,
      scrollLeft: boardEl.scrollLeft,
    };
    setIsPanning(true);
  };

  useEffect(() => {
    if (!isPanning) return;

    const handleMouseMove = (e: MouseEvent) => {
      const boardEl = scrollContainerRef.current;
      if (!boardEl || !panStateRef.current.isPanning) return;
      e.preventDefault();
      const x = e.pageX - boardEl.offsetLeft;
      const walk = (x - panStateRef.current.startX) * 1.25;
      boardEl.scrollLeft = panStateRef.current.scrollLeft - walk;
    };

    const handleMouseUp = () => {
      panStateRef.current.isPanning = false;
      setIsPanning(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isPanning]);

  const handleDragStart = (e: React.DragEvent, taskId: string | number) => {
    e.dataTransfer.setData("text/plain", String(taskId));
    e.dataTransfer.effectAllowed = "move";
    setDraggedTaskId(taskId);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    const taskIdStr = e.dataTransfer.getData("text/plain");
    if (taskIdStr) {
      const task = tasks.find((t) => String(t.id) === taskIdStr);
      if (task && task.status !== targetStatus) {
        onStatusChange(task.id, targetStatus);
      }
    }
    setDraggedTaskId(null);
  };

  if (tasks.length === 0 && hasActiveFilters) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 py-16 px-6 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          No tasks match your active filters
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Try adjusting your search query, project, client, module, employee, or date range filters.
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-full space-y-2.5">
      {/* FlowBoard Workspace Subheader + Quick-Jump Status Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold border border-indigo-200/80 dark:border-indigo-800/70">
            <Sparkles className="w-3 h-3" />
            FlowBoard
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {COLUMNS.map((col) => {
              const count = tasks.filter((t) => t.status === col.status).length;
              return (
                <button
                  key={col.status}
                  type="button"
                  onClick={() => scrollToColumn(col.status)}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${col.stripeClass}`} />
                  <span>{col.title}</span>
                  <span className="font-mono text-[10px] text-slate-400">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Horizontal Scrollable Board Container */}
      <div className="relative w-full max-w-full">
        {canScrollLeft && (
          <div className="xl:hidden pointer-events-none absolute left-0 top-0 bottom-3 w-8 bg-gradient-to-r from-slate-50/90 dark:from-slate-950/90 to-transparent z-10 rounded-l-2xl" />
        )}
        {canScrollRight && (
          <div className="xl:hidden pointer-events-none absolute right-0 top-0 bottom-3 w-8 bg-gradient-to-l from-slate-50/90 dark:from-slate-950/90 to-transparent z-10 rounded-r-2xl" />
        )}

        <div
          ref={scrollContainerRef}
          onScroll={updateScrollIndicators}
          onMouseDown={handleBoardMouseDown}
          className={`flex flex-nowrap gap-4 overflow-x-auto overflow-y-hidden xl:grid xl:grid-cols-5 xl:overflow-visible pb-1 pt-0.5 select-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
            isPanning ? "cursor-grabbing" : "cursor-grab sm:cursor-default"
          }`}
        >
          {COLUMNS.map((col) => {
            const Icon = col.icon;
            const rawColumnTasks = tasks.filter((t) => t.status === col.status);
            const sortMode = columnSort[col.status] || "default";
            const columnTasks = [...rawColumnTasks].sort((a, b) => {
              if (sortMode === "priority") {
                return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
              }
              if (sortMode === "dueDate") {
                if (!a.dueDate && !b.dueDate) return 0;
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return a.dueDate.localeCompare(b.dueDate);
              }
              return 0;
            });

            const columnMinutes = columnTasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);
            const isTarget = dragOverColumn === col.status;

            return (
              <div
                key={col.status}
                ref={(el) => {
                  columnRefs.current[col.status] = el;
                }}
                onDragOver={(e) => handleDragOver(e, col.status)}
                onDragLeave={() => setDragOverColumn(null)}
                onDrop={(e) => handleDrop(e, col.status)}
                className={`w-[276px] min-w-[276px] max-w-[276px] sm:w-[304px] sm:min-w-[304px] sm:max-w-[304px] lg:w-[328px] lg:min-w-[328px] lg:max-w-[328px] xl:w-auto xl:min-w-0 xl:max-w-none shrink-0 flex flex-col rounded-2xl border transition-all h-[calc(100vh-335px)] min-h-[320px] max-h-[640px] snap-start ${
                  isTarget
                    ? `${col.dropBorderClass} shadow-md ring-2 ring-indigo-500/20`
                    : "border-slate-200/90 dark:border-slate-800 bg-slate-100/75 dark:bg-slate-900/65"
                }`}
              >
                {/* Top Status Accent Stripe */}
                <div className={`h-1 w-full rounded-t-2xl shrink-0 ${col.stripeClass}`} />

                {/* Sticky Column Header */}
                <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/90 backdrop-blur-xs shrink-0 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative flex items-center">
                      <Icon className={`w-4 h-4 ${col.iconClass}`} />
                      {col.pulseDot && (
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                      )}
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {col.title}
                    </h3>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${col.badgeClass}`}
                    >
                      {columnTasks.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 relative">
                    <span
                      className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mr-1"
                      title="Total logged time"
                    >
                      {formatMinutes(columnMinutes)}
                    </span>

                    {onOpenCreateWithStatus && (
                      <button
                        type="button"
                        onClick={() => onOpenCreateWithStatus(col.status)}
                        title={`Add task in ${col.title}`}
                        className="p-1 inline-flex items-center justify-center shrink-0 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuCol(openMenuCol === col.status ? null : col.status);
                      }}
                      title="Column options"
                      className="p-1 inline-flex items-center justify-center shrink-0 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {openMenuCol === col.status && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 top-8 z-30 w-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1 text-xs"
                      >
                        {onOpenCreateWithStatus && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuCol(null);
                              onOpenCreateWithStatus(col.status);
                            }}
                            className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-blue-500" />
                            <span>Add Task</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setColumnSort((prev) => ({ ...prev, [col.status]: "priority" }));
                            setOpenMenuCol(null);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5 text-amber-500" />
                          <span>Sort by Priority</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setColumnSort((prev) => ({ ...prev, [col.status]: "dueDate" }));
                            setOpenMenuCol(null);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Sort by Due Date</span>
                        </button>
                        {sortMode !== "default" && (
                          <button
                            type="button"
                            onClick={() => {
                              setColumnSort((prev) => ({ ...prev, [col.status]: "default" }));
                              setOpenMenuCol(null);
                            }}
                            className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-500 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset Sort</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Vertically Scrollable Cards Area */}
                <div
                  data-column-scroll="true"
                  className="flex-1 overflow-y-auto p-3 space-y-2.5 overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                >
                  {columnTasks.map((task) => {
                    const isDragging = String(draggedTaskId) === String(task.id);
                    const isUpdating = String(updatingTaskId) === String(task.id);
                    const isOverdue =
                      Boolean(task.dueDate) &&
                      task.dueDate! < today &&
                      task.status !== "Completed" &&
                      task.status !== "Cancelled";
                    const isUrgent = task.priority === "URGENT";
                    const progress =
                      task.status === "Completed"
                        ? 100
                        : Math.min(100, Math.max(0, task.completionPercentage ?? 0));

                    return (
                      <div
                        key={task.id}
                        draggable={!isUpdating}
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => onTaskClick(task)}
                        className={`relative bg-white dark:bg-slate-900 rounded-xl border transition-all cursor-grab active:cursor-grabbing group ${
                          isCompact ? "p-2.5" : "p-3.5"
                        } ${
                          isUrgent
                            ? "border-rose-300 dark:border-rose-800/80 shadow-xs hover:shadow-md hover:border-rose-400"
                            : isOverdue
                            ? "border-amber-300 dark:border-amber-800/80 shadow-xs hover:shadow-md hover:border-amber-400"
                            : "border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-indigo-400 dark:hover:border-indigo-600"
                        } ${isDragging ? "opacity-40 scale-95" : ""} ${
                          isUpdating ? "opacity-70 pointer-events-none" : ""
                        }`}
                      >
                        {isUpdating && (
                          <div className="absolute top-2 right-2 z-10">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                          </div>
                        )}

                        {/* Top Row: Task Key + Overdue + Priority */}
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {viewSettings.showTaskId && (
                              <span className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                                {task.taskKey}
                              </span>
                            )}
                            {isOverdue && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                Overdue
                              </span>
                            )}
                          </div>
                          <PriorityBadge priority={task.priority} showText={isUrgent} />
                        </div>

                        {/* Task Title */}
                        <h4
                          className={`font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 break-words group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors ${
                            isCompact ? "text-xs mb-1.5" : "text-[13px] leading-snug mb-2"
                          }`}
                        >
                          {task.title}
                        </h4>

                        {/* Project / Client / Module Tags */}
                        {(viewSettings.showProject || viewSettings.showClientModule) && (
                          <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                            {viewSettings.showProject && task.project && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 max-w-full truncate"
                                title={task.project.name}
                              >
                                <FolderKanban className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                                <span className="truncate">{task.project.name}</span>
                              </span>
                            )}

                            {viewSettings.showClientModule && task.client && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 max-w-[130px] truncate"
                                title={task.client.name}
                              >
                                <Briefcase className="w-2.5 h-2.5 text-blue-500 shrink-0" />
                                <span className="truncate">{task.client.name}</span>
                              </span>
                            )}

                            {viewSettings.showClientModule && task.module && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 max-w-[130px] truncate"
                                title={task.module.name}
                              >
                                <Layers className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                                <span className="truncate">{task.module.name}</span>
                              </span>
                            )}
                          </div>
                        )}

                        {/* Progress Bar */}
                        <div className="mb-2.5">
                          <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                            <span>Progress</span>
                            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                              {progress}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                progress === 100
                                  ? "bg-emerald-500"
                                  : isOverdue
                                  ? "bg-rose-500"
                                  : "bg-indigo-500"
                              }`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        {/* Footer: Assignee, Due Date & Quick Status Fallback */}
                        <div
                          className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {viewSettings.showAssignee && task.assignee && (
                              <span
                                title={`Assigned to ${task.assignee.name}`}
                                className="inline-flex items-center gap-1.5 min-w-0"
                              >
                                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[10px] font-bold grid place-items-center leading-none tracking-tight select-none shrink-0">
                                  {task.assignee.name
                                    .split(" ")
                                    .map((p) => p[0])
                                    .join("")
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </span>
                                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-[90px]">
                                  {task.assignee.name}
                                </span>
                              </span>
                            )}

                            {viewSettings.showDueDate && task.dueDate && (
                              <span
                                className={`inline-flex items-center gap-1 font-mono text-[10px] shrink-0 ${
                                  isOverdue
                                    ? "text-rose-600 dark:text-rose-400 font-semibold"
                                    : "text-slate-500 dark:text-slate-400"
                                }`}
                                title={`Due ${task.dueDate}`}
                              >
                                <Calendar className="w-3 h-3" />
                                <span>{formatDisplayDate(task.dueDate)}</span>
                              </span>
                            )}
                          </div>

                          {/* Touch/Keyboard Status Fallback */}
                          <select
                            aria-label={`Change status for ${task.taskKey}`}
                            value={task.status}
                            disabled={isUpdating}
                            onChange={(e) => onStatusChange(task.id, e.target.value as TaskStatus)}
                            className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer shrink-0"
                          >
                            {STATUS_LIST.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}

                  {columnTasks.length === 0 && (
                    <div className="py-10 px-3 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-white/40 dark:bg-slate-900/30">
                      No tasks in this status
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
