"use client";

import React, { useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  SortingState,
  flexRender,
  ColumnDef,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Trash2,
} from "lucide-react";
import { TaskWithRelations, TaskStatus } from "@/lib/types";
import { Client, Module } from "@/db/schema";
import SingleSelect from "@/components/ui/single-select";
import {
  DEPLOY_LIST,
  STATUS_LIST,
  STATUS_STYLES,
  TIME_PRESET_OPTIONS,
} from "@/lib/constants";
import {
  formatSheetDate,
  formatSheetTime,
  formatSheetTotalTime,
} from "@/lib/utils";

interface TaskTableProps {
  tasks: TaskWithRelations[];
  clients: Client[];
  modules: Module[];
  dailyTotals: Record<string, number>;
  onTaskClick: (task: TaskWithRelations) => void;
  onEditTask: (task: TaskWithRelations) => void;
  onDeleteTask: (task: TaskWithRelations) => void;
  onQuickFieldUpdate: (
    taskId: number,
    updates: Partial<{
      clientId: number | string;
      moduleId: number | string | null;
      deploy: string | null;
      status: TaskStatus;
      totalMinutes: number;
    }>
  ) => void;
  onTimerToggled: () => void;
}

export function TaskTable({
  tasks,
  clients,
  modules,
  dailyTotals,
  onTaskClick,
  onEditTask,
  onDeleteTask,
  onQuickFieldUpdate,
  onTimerToggled,
}: TaskTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "date", desc: true },
  ]);

  const columns = useMemo<ColumnDef<TaskWithRelations>[]>(
    () => [
      // A: Date
      {
        accessorKey: "date",
        header: ({ column }) => (
          <button
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 transition-colors"
          >
            <span>Date</span>
            {column.getIsSorted() === "asc" ? (
              <ArrowUp className="w-3.5 h-3.5" />
            ) : column.getIsSorted() === "desc" ? (
              <ArrowDown className="w-3.5 h-3.5" />
            ) : (
              <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-60" />
            )}
          </button>
        ),
        cell: (info) => (
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
            {formatSheetDate(String(info.getValue()))}
          </span>
        ),
      },

      // B: Client
      {
        id: "clientName",
        accessorFn: (row) => row.client?.name || "",
        header: "Client",
        cell: ({ row }) => {
          const task = row.original;
          return (
            <div onClick={(e) => e.stopPropagation()} className="w-[140px]">
              <SingleSelect
                options={clients.map((c) => ({ value: c.id, label: c.name }))}
                value={task.clientId}
                onChange={(val) =>
                  onQuickFieldUpdate(task.id, {
                    clientId: /^\d+$/.test(String(val)) ? Number(val) : String(val),
                  })
                }
                isSearch
                placeholder="Client"
              />
            </div>
          );
        },
      },

      // C: Module
      {
        id: "moduleName",
        accessorFn: (row) => row.module?.name || "",
        header: "Module",
        cell: ({ row }) => {
          const task = row.original;
          return (
            <div onClick={(e) => e.stopPropagation()} className="w-[155px]">
              <SingleSelect
                options={[
                  { value: "", label: "-- Select --" },
                  ...modules.map((m) => ({ value: m.id, label: m.name })),
                ]}
                value={task.moduleId ?? ""}
                onChange={(val) =>
                  onQuickFieldUpdate(task.id, {
                    moduleId: val === "" ? null : /^\d+$/.test(String(val)) ? Number(val) : String(val),
                  })
                }
                isSearch
                placeholder="Module"
              />
            </div>
          );
        },
      },

      // D: Task Description
      {
        accessorKey: "title",
        header: "Task Description",
        cell: ({ row }) => {
          const task = row.original;
          return (
            <div className="min-w-[240px] max-w-lg">
              <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer block leading-snug">
                {task.title}
              </span>
            </div>
          );
        },
      },

      // E: Deploy
      {
        accessorKey: "deploy",
        header: "Deploy",
        cell: ({ row }) => {
          const task = row.original;
          return (
            <div onClick={(e) => e.stopPropagation()} className="w-[155px]">
              <SingleSelect
                options={[
                  { value: "", label: "--" },
                  ...DEPLOY_LIST.map((d) => ({ value: d, label: d })),
                ]}
                value={task.deploy || ""}
                onChange={(val) =>
                  onQuickFieldUpdate(task.id, {
                    deploy: val ? String(val) : null,
                  })
                }
                placeholder="--"
              />
            </div>
          );
        },
      },

      // F: Status
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const task = row.original;
          const style = STATUS_STYLES[task.status] || STATUS_STYLES["Pending"];
          return (
            <div onClick={(e) => e.stopPropagation()} className="w-[185px]">
              <SingleSelect
                options={[...STATUS_LIST]}
                value={task.status}
                onChange={(val) =>
                  onQuickFieldUpdate(task.id, {
                    status: String(val) as TaskStatus,
                  })
                }
                selectStyle={`${style.bg} ${style.text} ${style.border} font-semibold`}
              />
            </div>
          );
        },
      },

      // G: Time
      {
        accessorKey: "totalMinutes",
        header: "Time",
        cell: ({ row }) => {
          const task = row.original;
          const mins = task.totalMinutes || 0;
          const hasPreset = TIME_PRESET_OPTIONS.some((o) => o.minutes === mins);
          const timeOptions = [
            ...(!hasPreset ? [{ value: mins, label: formatSheetTime(mins) }] : []),
            ...TIME_PRESET_OPTIONS.map((opt) => ({ value: opt.minutes, label: opt.label })),
          ];
          return (
            <div onClick={(e) => e.stopPropagation()} className="w-[115px]">
              <SingleSelect
                options={timeOptions}
                value={mins}
                onChange={(val) =>
                  onQuickFieldUpdate(task.id, {
                    totalMinutes: Number(val) || 0,
                  })
                }
              />
            </div>
          );
        },
      },

      // H: Total Time (daily total for that row's Date)
      {
        id: "dailyTotal",
        header: "Total Time",
        cell: ({ row }) => {
          const task = row.original;
          const dayMinutes = dailyTotals[task.date] ?? 0;
          return (
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              {formatSheetTotalTime(dayMinutes)}
            </span>
          );
        },
      },

      // Actions: Timer, Edit, Delete
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const task = row.original;
          return (
            <div
              className="flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => onEditTask(task)}
                className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded transition-colors"
                title="Edit task"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onDeleteTask(task)}
                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded transition-colors"
                title="Delete task"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [clients, modules, dailyTotals, onEditTask, onDeleteTask, onQuickFieldUpdate, onTimerToggled]
  );

  const table = useReactTable({
    data: tasks,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  });

  const grandTotalMinutes = useMemo(
    () => tasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0),
    [tasks]
  );

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr
                key={headerGroup.id}
                className="bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="py-2.5 px-3 font-bold whitespace-nowrap"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => {
                const task = row.original;
                const isOnHold = task.status === "On Hold";
                return (
                  <tr
                    key={row.id}
                    onClick={() => onTaskClick(task)}
                    className={`cursor-pointer transition-colors group ${
                      isOnHold
                        ? "bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-100/70 dark:hover:bg-amber-950/30"
                        : "hover:bg-slate-50/90 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="py-2 px-3">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-12 text-center text-slate-400 dark:text-slate-500"
                >
                  No tasks match your current filter criteria.
                </td>
              </tr>
            )}
          </tbody>

          {tasks.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t-2 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                <td colSpan={6} className="py-2.5 px-3">
                  Filtered Tasks: {tasks.length}
                </td>
                <td className="py-2.5 px-3 font-mono text-blue-600 dark:text-blue-400 whitespace-nowrap">
                  {formatSheetTotalTime(grandTotalMinutes)}
                </td>
                <td colSpan={2} className="py-2.5 px-3" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pagination Controls (10 rows per page) */}
      {table.getPageCount() > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-xs text-slate-500">
          <div>
            Showing{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {table.getState().pagination.pageIndex * 10 + 1}
            </span>
            –
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {Math.min((table.getState().pagination.pageIndex + 1) * 10, tasks.length)}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {tasks.length}
            </span>{" "}
            &bull; Page{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {table.getState().pagination.pageIndex + 1}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {table.getPageCount()}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
