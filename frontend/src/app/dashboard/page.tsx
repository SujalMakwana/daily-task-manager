"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { formatMinutes } from "@/lib/utils";
import { StatusBadge } from "@/components/tasks/status-badge";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { TaskDetailDrawer } from "@/components/tasks/task-detail-drawer";
import { TaskWithRelations, SessionUser, EmployeeAssignmentItem } from "@/lib/types";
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
  Users,
  ClipboardCheck,
  Network,
  FolderKanban,
  Layers,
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
  const [user, setUser] = useState<SessionUser | null>(null);
  const [data, setData] = useState<{
    summary?: {
      totalTasks: number;
      todayTasksCount: number;
      pendingCount?: number;
      inProgressCount: number;
      doneCount: number;
      blockedCount: number;
      overdueCount?: number;
      totalEmployees?: number;
      activeEmployees?: number;
      totalProjects?: number;
      activeProjects?: number;
      dailyReportSubmissionRate?: number;
      todayDailyReportSubmitted?: boolean;
      totalMinutes: number;
      todayMinutes: number;
      weekMinutes: number;
      monthMinutes: number;
    };
    timeByClient?: { id: number; name: string; minutes: number; hours: number; formattedTime: string }[];
    tasksByStatus?: { status: string; count: number; minutes: number }[];
    timeByDate?: { date: string; minutes: number; hours: number; count: number }[];
    productivityByDepartment?: { id: string; name: string; taskCount: number; completedCount: number; hours: number; completionRate: number }[];
    completionByEmployee?: { id: string; name: string; departmentName: string; taskCount: number; completedCount: number; overdueCount: number; completionRate: number; formattedTime: string }[];
  } | null>(null);

  const [recentTasks, setRecentTasks] = useState<TaskWithRelations[]>([]);
  const [myAssignments, setMyAssignments] = useState<EmployeeAssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [meRes, repRes, tasksRes, assignRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/reports?period=all"),
        fetch("/api/tasks"),
        fetch("/api/assignments?status=ACTIVE"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setUser(me.user || null);
      }
      if (repRes.ok) {
        const repData = await repRes.json();
        setData(repData);
      }
      if (tasksRes.ok) {
        const tData = await tasksRes.json();
        setRecentTasks(tData.tasks?.slice(0, 6) || []);
      }
      if (assignRes.ok) {
        const aData = await assignRes.json();
        setMyAssignments(aData.assignments || []);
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
  const activeClients = [...timeByClient]
    .filter((c) => c.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 10);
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
              {user?.role === "ADMIN"
                ? "Office Productivity Overview"
                : user?.role === "MANAGER"
                ? `Team Dashboard • ${user.name}`
                : `Welcome back, ${user?.name || "Employee"}`}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {user?.role === "ADMIN"
                ? "Monitor all employees, daily work reports, departments, and office task completion."
                : user?.role === "MANAGER"
                ? "Track your team's daily tasks, pending reviews, and sprint progress."
                : "Your daily tasks, overdue alerts, and daily work report status."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {user?.role !== "ADMIN" && (
              <Link
                href="/daily-reports"
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold shadow-xs transition-colors ${
                  summary?.todayDailyReportSubmitted
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-amber-500 hover:bg-amber-600 text-slate-950"
                }`}
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>
                  {summary?.todayDailyReportSubmitted ? "Report Submitted" : "Submit Daily Report"}
                </span>
              </Link>
            )}
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
            >
              <span>View Task Board</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-xs text-slate-400">Compiling dashboard analytics...</p>
          </div>
        ) : (
          <>
            {/* Top 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 leading-none">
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
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 leading-none">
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
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 leading-none">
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
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 leading-none">
                  <AlertOctagon className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Role-specific Secondary KPI Strip for Admin / Manager */}
            {(user?.role === "ADMIN" || user?.role === "MANAGER") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">
                      {user.role === "ADMIN" ? "Total / Active Employees" : "Team Members"}
                    </p>
                    <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {summary?.activeEmployees ?? 0} / {summary?.totalEmployees ?? 0}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 leading-none">
                    <Users className="w-4 h-4" />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">Active / Total Projects</p>
                    <p className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                      {summary?.activeProjects ?? 0} / {summary?.totalProjects ?? 0}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 leading-none">
                    <Briefcase className="w-4 h-4" />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">Overdue Tasks</p>
                    <p className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                      {summary?.overdueCount ?? 0}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 leading-none">
                    <AlertOctagon className="w-4 h-4" />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">Daily Report Rate</p>
                    <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      {summary?.dailyReportSubmissionRate ?? 0}%
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 leading-none">
                    <ClipboardCheck className="w-4 h-4" />
                  </div>
                </div>
              </div>
            )}

            {/* Time Metrics Row: Today / This Week / This Month */}
            <div className="p-5 rounded-xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white shadow-md">
              <div className="flex items-center gap-2 mb-4">
                <Timer className="w-5 h-5 text-blue-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-blue-200">
                  Total Time Worked
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-700/60">
                <div className="py-2 first:pt-0 sm:py-0 sm:px-4 sm:first:pl-0">
                  <span className="text-xs text-slate-400 font-medium">Today</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-white mt-1">
                    {formatMinutes(summary?.todayMinutes)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Logged across daily tasks</p>
                </div>

                <div className="py-2 sm:py-0 sm:px-4">
                  <span className="text-xs text-slate-400 font-medium">This Week</span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-blue-300 mt-1">
                    {formatMinutes(summary?.weekMinutes)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Current sprint total</p>
                </div>

                <div className="py-2 last:pb-0 sm:py-0 sm:px-4">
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
              {/* Chart 1: Time by Client (Modern Horizontal Bar) */}
              <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-blue-500" />
                    <span>Time Spent by Client</span>
                  </h3>
                  {activeClients.length > 0 && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                      {activeClients.length} {activeClients.length === 1 ? "Active" : "Active"}
                    </span>
                  )}
                </div>

                {activeClients.length > 0 ? (
                  <div className="h-72 w-full">
                    <ApexChart
                      type="bar"
                      height={275}
                      series={[
                        {
                          name: "Hours",
                          data: activeClients.map((c) => c.hours),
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
                            horizontal: true,
                            borderRadius: 6,
                            borderRadiusApplication: "end",
                            barHeight: activeClients.length <= 3 ? "38%" : "58%",
                            distributed: true,
                          },
                        },
                        colors: ["#3b82f6", "#6366f1", "#06b6d4", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899"],
                        fill: {
                          type: "gradient",
                          gradient: {
                            shade: isDark ? "dark" : "light",
                            type: "horizontal",
                            shadeIntensity: 0.25,
                            opacityFrom: 0.95,
                            opacityTo: 0.85,
                            stops: [0, 100],
                          },
                        },
                        legend: { show: false },
                        dataLabels: {
                          enabled: true,
                          formatter: (_val, opts) => {
                            const item = activeClients[opts?.dataPointIndex ?? -1];
                            return item ? item.formattedTime : `${_val}h`;
                          },
                          offsetX: 6,
                          style: {
                            fontSize: "11px",
                            fontWeight: 600,
                            colors: [isDark ? "#e2e8f0" : "#334155"],
                          },
                        },
                        grid: {
                          borderColor: isDark ? "#1e293b" : "#f1f5f9",
                          strokeDashArray: 4,
                          xaxis: { lines: { show: true } },
                          yaxis: { lines: { show: false } },
                        },
                        xaxis: {
                          categories: activeClients.map((c) => c.name),
                          labels: {
                            formatter: (val) => `${val}h`,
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
                            maxWidth: 140,
                            style: {
                              colors: isDark ? "#cbd5e1" : "#334155",
                              fontSize: "12px",
                              fontWeight: 600,
                            },
                          },
                        },
                        tooltip: {
                          theme: isDark ? "dark" : "light",
                          y: {
                            formatter: (val, opts) => {
                              const item = activeClients[opts?.dataPointIndex ?? -1];
                              return item ? `${item.formattedTime} (${val} hrs)` : `${val} hrs`;
                            },
                          },
                        },
                      }}
                    />
                  </div>
                ) : (
                  <div className="h-72 flex flex-col items-center justify-center text-xs text-slate-400 gap-1.5">
                    <Briefcase className="w-6 h-6 text-slate-300 dark:text-slate-700" />
                    <span>No client time recorded yet.</span>
                  </div>
                )}
              </div>

              {/* Chart 2: Tasks by Status */}
              <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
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
                      height={275}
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
                        fill: {
                          type: "gradient",
                        },
                        stroke: {
                          width: 3,
                          colors: [isDark ? "#0f172a" : "#ffffff"],
                        },
                        plotOptions: {
                          pie: {
                            donut: {
                              size: "70%",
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
                                  fontSize: "22px",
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
                          markers: { size: 6 },
                          labels: {
                            colors: isDark ? "#cbd5e1" : "#475569",
                          },
                        },
                        tooltip: {
                          theme: isDark ? "dark" : "light",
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
                        theme: isDark ? "dark" : "light",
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

            {/* Admin / Manager: Employee Completion & Department Productivity */}
            {(user?.role === "ADMIN" || user?.role === "MANAGER") &&
              (data?.completionByEmployee?.length || 0) > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-500" />
                      <span>Employee Task Completion</span>
                    </h3>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-64 overflow-y-auto">
                      {data?.completionByEmployee?.slice(0, 8).map((emp) => (
                        <div key={emp.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {emp.name}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {emp.departmentName} &bull; {emp.completedCount}/{emp.taskCount} tasks
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                              {emp.completionRate}%
                            </span>
                            <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full"
                                style={{ width: `${emp.completionRate}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <Network className="w-4 h-4 text-indigo-500" />
                      <span>Department Productivity</span>
                    </h3>
                    {(data?.productivityByDepartment?.length || 0) > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-64 overflow-y-auto">
                        {data?.productivityByDepartment?.map((dept) => (
                          <div key={dept.id} className="py-2.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {dept.name}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {dept.completedCount}/{dept.taskCount} tasks &bull; {dept.hours}h logged
                              </p>
                            </div>
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                              {dept.completionRate}%
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-10 text-center text-xs text-slate-400">
                        No departments configured yet.
                      </div>
                    )}
                  </div>
                </div>
              )}

            {/* Employee Hierarchical Assignments: Project -> Client -> Modules */}
            {user?.role !== "ADMIN" && myAssignments.length > 0 && (
              <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-blue-500" />
                  <span>My Assigned Projects, Clients &amp; Modules</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Array.from(
                    myAssignments.reduce((projMap, a) => {
                      const pKey = `${a.projectKey} • ${a.projectName}`;
                      if (!projMap.has(pKey)) projMap.set(pKey, new Map<string, string[]>());
                      const clientMap = projMap.get(pKey)!;
                      if (!clientMap.has(a.clientName)) clientMap.set(a.clientName, []);
                      clientMap.get(a.clientName)!.push(a.moduleName);
                      return projMap;
                    }, new Map<string, Map<string, string[]>>())
                  ).map(([projTitle, clientMap]) => (
                    <div
                      key={projTitle}
                      className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                      <p className="text-xs font-bold text-blue-600 dark:text-blue-400">
                        {projTitle}
                      </p>
                      {Array.from(clientMap.entries()).map(([cName, mods]) => (
                        <div key={cName} className="pl-3 border-l-2 border-indigo-300 dark:border-indigo-700 space-y-1">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {cName}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {mods.map((mName) => (
                              <span
                                key={mName}
                                className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                              >
                                <Layers className="w-2.5 h-2.5" />
                                {mName}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0">
                        {t.taskKey}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          {t.title}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {t.client?.name} {t.module ? `• ${t.module.name}` : ""}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pl-0 sm:pl-2"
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
