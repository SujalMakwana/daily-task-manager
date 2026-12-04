"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { formatMinutes } from "@/lib/utils";
import { StatusBadge } from "@/components/tasks/status-badge";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { TaskDetailDrawer } from "@/components/tasks/task-detail-drawer";
import { TaskWithRelations } from "@/lib/types";
import {
  CheckCircle2,
  Clock,
  ListTodo,
  AlertOctagon,
  Calendar,
  Briefcase,
  TrendingUp,
  ArrowUpRight,
  Loader2,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { ApexChart } from "@/components/ui/apex-chart";
import { useTheme } from "@/components/theme-provider";
import { STATUS_STYLES } from "@/lib/constants";

const STATUS_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_STYLES).map(([k, v]) => [k, v.chartColor])
);

export default function DashboardPage() {
  const { isDark } = useTheme();
  const [data, setData] = useState<{
    summary?: {
      totalTasks: number;
      todayTasksCount: number;
      inProgressCount: number;
      doneCount: number;
      blockedCount: number;
      totalMinutes: number;
      todayMinutes: number;
      weekMinutes: number;
      monthMinutes: number;
    };
    timeByClient?: { id: number; name: string; minutes: number; hours: number; formattedTime: string }[];
    tasksByStatus?: { status: string; count: number; minutes: number }[];
    timeByDate?: { date: string; minutes: number; hours: number; count: number }[];
  } | null>(null);

  const [recentTasks, setRecentTasks] = useState<TaskWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [repRes, tasksRes] = await Promise.all([
        fetch("/api/reports?period=all"),
        fetch("/api/tasks"),
      ]);
      if (repRes.ok) {
        const repData = await repRes.json();
        setData(repData);
      }
      if (tasksRes.ok) {
        const tData = await tasksRes.json();
        setRecentTasks(tData.tasks?.slice(0, 6) || []);
      }
    } catch (err) {
      console.error("Dashboard error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const summary = data?.summary;
  const timeByClient = data?.timeByClient || [];
  const timeByDate = data?.timeByDate || [];
  const tasksByStatus = (data?.tasksByStatus || []).map((s) => ({
    name: s.status,
    value: s.count,
    rawStatus: s.status,
  }));

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Workspace Overview
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Daily sprint metrics, active time counters, and client workloads.
            </p>
          </div>
          <Link
            href="/tasks"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors self-start sm:self-auto"
          >
            <span>View Task Board</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-xs text-slate-400">Compiling dashboard analytics...</p>
          </div>
        ) : (
          <>
            {/* Top 4 KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Card 1: Today's Tasks */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Scheduled Today</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {summary?.todayTasksCount || 0}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {summary?.totalTasks || 0} total in backlog
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Calendar className="w-5 h-5" />
                </div>
              </div>

              {/* Card 2: In Progress */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">In Progress</p>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                    {summary?.inProgressCount || 0}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Active development</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              {/* Card 3: Done */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Completed Tasks</p>
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {summary?.doneCount || 0}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Done & verified</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              {/* Card 4: Blocked */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Blocked Issues</p>
                  <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                    {summary?.blockedCount || 0}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Needs unblocking</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertOctagon className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Time Metrics Row: Today / This Week / This Month */}
            <div className="p-5 rounded-xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white shadow-md">
              <div className="flex items-center gap-2 mb-4">
                <Timer className="w-5 h-5 text-blue-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-blue-200">
                  Total Time Worked
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-700/60">
                <div className="pt-2 sm:pt-0 sm:px-4">
                  <span className="text-xs text-slate-400 font-medium">Today</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-white mt-1">
                    {formatMinutes(summary?.todayMinutes)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Logged across daily tasks</p>
                </div>

                <div className="pt-2 sm:pt-0 sm:px-4">
                  <span className="text-xs text-slate-400 font-medium">This Week</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-blue-300 mt-1">
                    {formatMinutes(summary?.weekMinutes)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Current sprint total</p>
                </div>

                <div className="pt-2 sm:pt-0 sm:px-4">
                  <span className="text-xs text-slate-400 font-medium">This Month</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-indigo-300 mt-1">
                    {formatMinutes(summary?.monthMinutes)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Monthly billing hours</p>
                </div>
              </div>
            </div>

            {/* Charts Grid: Time By Client & Tasks By Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Chart 1: Time by Client */}
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-blue-500" />
                    <span>Time Spent by Client (Hours)</span>
                  </h3>
                </div>

                {timeByClient.length > 0 ? (
                  <div className="h-72 w-full">
                    <ApexChart
                      type="bar"
                      height={270}
                      series={[
                        {
                          name: "Hours",
                          data: timeByClient.map((c) => c.hours),
                        },
                      ]}
                      options={{
                        chart: {
                          toolbar: { show: false },
                          background: "transparent",
                          fontFamily: "inherit",
                          animations: { enabled: true, speed: 600 },
                        },
                        theme: { mode: isDark ? "dark" : "light" },
                        plotOptions: {
                          bar: {
                            borderRadius: 8,
                            borderRadiusApplication: "end",
                            columnWidth: "44%",
                            distributed: true,
                          },
                        },
                        colors: ["#3b82f6", "#6366f1", "#0ea5e9", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899"],
                        legend: { show: false },
                        dataLabels: {
                          enabled: true,
                          formatter: (val) => `${val}h`,
                          offsetY: -18,
                          style: {
                            fontSize: "11px",
                            fontWeight: 600,
                            colors: [isDark ? "#cbd5e1" : "#475569"],
                          },
                        },
                        grid: {
                          borderColor: isDark ? "#1e293b" : "#f1f5f9",
                          strokeDashArray: 4,
                        },
                        xaxis: {
                          categories: timeByClient.map((c) => c.name),
                          labels: {
                            style: {
                              colors: isDark ? "#94a3b8" : "#64748b",
                              fontSize: "11px",
                            },
                          },
                          axisBorder: { show: false },
                          axisTicks: { show: false },
                        },
                        yaxis: {
                          labels: {
                            formatter: (val) => `${val}h`,
                            style: {
                              colors: isDark ? "#94a3b8" : "#64748b",
                              fontSize: "11px",
                            },
                          },
                        },
                        tooltip: {
                          theme: "light",
                          y: { formatter: (val) => `${val} hrs` },
                        },
                      }}
                    />
                  </div>
                ) : (
                  <div className="h-72 flex items-center justify-center text-xs text-slate-400">
                    No client time recorded yet.
                  </div>
                )}
              </div>

              {/* Chart 2: Tasks by Status */}
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-500" />
                    <span>Tasks Distribution by Status</span>
                  </h3>
                </div>

                {tasksByStatus.some((s) => s.value > 0) ? (
                  <div className="h-72 w-full">
                    <ApexChart
                      type="donut"
                      height={270}
                      series={tasksByStatus.filter((s) => s.value > 0).map((s) => s.value)}
                      options={{
                        chart: {
                          background: "transparent",
                          fontFamily: "inherit",
                        },
                        theme: { mode: isDark ? "dark" : "light" },
                        labels: tasksByStatus.filter((s) => s.value > 0).map((s) => s.name),
                        colors: tasksByStatus
                          .filter((s) => s.value > 0)
                          .map((s) => STATUS_COLORS[s.rawStatus] || "#3b82f6"),
                        stroke: {
                          width: 2,
                          colors: [isDark ? "#0f172a" : "#ffffff"],
                        },
                        plotOptions: {
                          pie: {
                            donut: {
                              size: "68%",
                              labels: {
                                show: true,
                                total: {
                                  show: true,
                                  label: "Total Tasks",
                                  color: isDark ? "#94a3b8" : "#64748b",
                                  fontSize: "12px",
                                },
                                value: {
                                  color: isDark ? "#f8fafc" : "#0f172a",
                                  fontSize: "20px",
                                  fontWeight: 700,
                                },
                              },
                            },
                          },
                        },
                        dataLabels: { enabled: false },
                        legend: {
                          position: "bottom",
                          fontSize: "11px",
                          labels: {
                            colors: isDark ? "#cbd5e1" : "#475569",
                          },
                        },
                        tooltip: {
                          theme: "light",
                        },
                      }}
                    />
                  </div>
                ) : (
                  <div className="h-72 flex items-center justify-center text-xs text-slate-400">
                    No tasks found.
                  </div>
                )}
              </div>
            </div>

            {/* Modern Spline Area Chart: Daily Hours Trend */}
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-500" />
                  <span>Daily Hours Trend</span>
                </h3>
                <span className="text-xs text-slate-400">Hours logged per day</span>
              </div>

              {timeByDate.length > 0 ? (
                <div className="h-72 w-full">
                  <ApexChart
                    type="area"
                    height={270}
                    series={[
                      {
                        name: "Hours Logged",
                        data: timeByDate.map((d) => d.hours),
                      },
                    ]}
                    options={{
                      chart: {
                        toolbar: { show: false },
                        background: "transparent",
                        fontFamily: "inherit",
                        zoom: { enabled: false },
                      },
                      theme: { mode: isDark ? "dark" : "light" },
                      stroke: { curve: "smooth", width: 3 },
                      colors: ["#3b82f6"],
                      fill: {
                        type: "gradient",
                        gradient: {
                          shadeIntensity: 1,
                          opacityFrom: 0.4,
                          opacityTo: 0.05,
                          stops: [0, 90, 100],
                        },
                      },
                      markers: {
                        size: 4,
                        strokeWidth: 2,
                        hover: { size: 6 },
                      },
                      dataLabels: { enabled: false },
                      grid: {
                        borderColor: isDark ? "#1e293b" : "#f1f5f9",
                        strokeDashArray: 4,
                      },
                      xaxis: {
                        categories: timeByDate.map((d) => d.date),
                        labels: {
                          style: {
                            colors: isDark ? "#94a3b8" : "#64748b",
                            fontSize: "11px",
                          },
                        },
                        axisBorder: { show: false },
                        axisTicks: { show: false },
                      },
                      yaxis: {
                        labels: {
                          formatter: (val) => `${val}h`,
                          style: {
                            colors: isDark ? "#94a3b8" : "#64748b",
                            fontSize: "11px",
                          },
                        },
                      },
                      tooltip: {
                        theme: "light",
                        y: { formatter: (val) => `${val} hrs` },
                      },
                    }}
                  />
                </div>
              ) : (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  No daily hours recorded yet.
                </div>
              )}
            </div>

            {/* Recent Tasks List */}
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <ListTodo className="w-4 h-4 text-blue-500" />
                  <span>Recent Active Tasks</span>
                </h3>
                <Link
                  href="/tasks"
                  className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                >
                  View All &rarr;
                </Link>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setDetailTaskId(t.id)}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0">
                        {t.taskKey}
                      </span>
                      <div className="truncate">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          {t.title}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {t.client?.name} {t.module ? `&bull; ${t.module.name}` : ""}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <StatusBadge status={t.status} />
                      <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {formatMinutes(t.totalMinutes)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <TaskDetailDrawer
          taskId={detailTaskId}
          isOpen={detailTaskId !== null}
          onClose={() => setDetailTaskId(null)}
          onEdit={() => {}}
          onDeleteSuccess={() => {
            setDetailTaskId(null);
            loadDashboard();
          }}
          onTaskUpdated={loadDashboard}
        />
      </div>
    </AppShell>
  );
}
