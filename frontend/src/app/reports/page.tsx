"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { formatMinutes } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import {
  FileSpreadsheet,
  Download,
  Printer,
  Calendar,
  Layers,
  Briefcase,
  PieChart as PieIcon,
  Clock,
  Loader2,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { ApexChart } from "@/components/ui/apex-chart";
import { useTheme } from "@/components/theme-provider";

type Period = "today" | "week" | "month" | "all";
type GroupBy = "client" | "module" | "status";

export default function ReportsPage() {
  const { isDark } = useTheme();
  const [period, setPeriod] = useState<Period>("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("client");
  const [tablePage, setTablePage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState<{
    summary?: {
      totalTasks: number;
      totalMinutes: number;
      todayMinutes: number;
      weekMinutes: number;
      monthMinutes: number;
    };
    timeByClient?: { id: number; name: string; minutes: number; hours: number; formattedTime: string; taskCount: number }[];
    timeByModule?: { id: number; name: string; clientName: string; minutes: number; hours: number; formattedTime: string; taskCount: number }[];
    tasksByStatus?: { status: string; count: number; minutes: number }[];
  } | null>(null);

  const { success, error } = useToast();

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports?period=${period}&groupBy=${groupBy}`);
      if (res.ok) {
        const data = await res.json();
        setReportData(data);
      }
    } catch {
      error("Error", "Failed to fetch reports");
    } finally {
      setLoading(false);
    }
  }, [period, groupBy, error]);

  useEffect(() => {
    setTablePage(1);
    fetchReport();
  }, [fetchReport, groupBy]);

  const summary = reportData?.summary;
  const timeByClient = reportData?.timeByClient || [];
  const timeByModule = reportData?.timeByModule || [];
  const tasksByStatus = reportData?.tasksByStatus || [];

  // Export to CSV
  const handleExportCSV = () => {
    try {
      let rows: string[][] = [];

      if (groupBy === "client") {
        rows.push(["Client Name", "Task Count", "Total Minutes", "Formatted Time", "Hours"]);
        timeByClient.forEach((c) => {
          rows.push([`"${c.name}"`, String(c.taskCount), String(c.minutes), `"${c.formattedTime}"`, String(c.hours)]);
        });
      } else if (groupBy === "module") {
        rows.push(["Module Name", "Client Name", "Task Count", "Total Minutes", "Formatted Time", "Hours"]);
        timeByModule.forEach((m) => {
          rows.push([`"${m.name}"`, `"${m.clientName}"`, String(m.taskCount), String(m.minutes), `"${m.formattedTime}"`, String(m.hours)]);
        });
      } else {
        rows.push(["Status", "Task Count", "Total Minutes", "Formatted Time"]);
        tasksByStatus.forEach((s) => {
          rows.push([`"${s.status}"`, String(s.count), String(s.minutes), `"${formatMinutes(s.minutes)}"`]);
        });
      }

      const csvContent = "data:text/csv;charset=utf-8," + rows.map((e) => e.join(",")).join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `daily_task_report_${groupBy}_${period}_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      success("Report Exported", "CSV file successfully generated.");
    } catch {
      error("Export Error", "Could not generate CSV file.");
    }
  };

  const handlePrintPDF = () => {
    window.print();
  };

  return (
    <AppShell>
      <div className="space-y-6 print:p-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Work & Time Reports
              </h1>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                Analytics
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Comprehensive breakdowns of time spent by client, module, and sprint status.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handlePrintPDF}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Controls: Time Period and Grouping Toggle */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
          {/* Period selector */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            {(["today", "week", "month", "all"] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-all ${
                  period === p
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {p === "today" ? "Today" : p === "week" ? "This Week" : p === "month" ? "This Month" : "All Time"}
              </button>
            ))}
          </div>

          {/* GroupBy selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Group By:</span>
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
              <button
                onClick={() => setGroupBy("client")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  groupBy === "client"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Client</span>
              </button>

              <button
                onClick={() => setGroupBy("module")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  groupBy === "module"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Module</span>
              </button>

              <button
                onClick={() => setGroupBy("status")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  groupBy === "status"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <PieIcon className="w-3.5 h-3.5" />
                <span>Status</span>
              </button>
            </div>
          </div>
        </div>

        {/* High-level summary banner */}
        <div className="p-5 rounded-xl bg-slate-900 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">
              Period Summary ({period.toUpperCase()})
            </span>
            <div className="text-2xl sm:text-3xl font-bold font-mono text-blue-400 mt-1">
              {formatMinutes(summary?.totalMinutes)}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Across {summary?.totalTasks || 0} tasks tracked
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="bg-slate-800/80 px-3.5 py-2 rounded-lg border border-slate-700">
              <span className="text-slate-400 block text-[11px]">Today</span>
              <span className="font-mono font-bold text-white text-sm">
                {formatMinutes(summary?.todayMinutes)}
              </span>
            </div>
            <div className="bg-slate-800/80 px-3.5 py-2 rounded-lg border border-slate-700">
              <span className="text-slate-400 block text-[11px]">This Week</span>
              <span className="font-mono font-bold text-white text-sm">
                {formatMinutes(summary?.weekMinutes)}
              </span>
            </div>
            <div className="bg-slate-800/80 px-3.5 py-2 rounded-lg border border-slate-700">
              <span className="text-slate-400 block text-[11px]">This Month</span>
              <span className="font-mono font-bold text-white text-sm">
                {formatMinutes(summary?.monthMinutes)}
              </span>
            </div>
          </div>
        </div>

        {/* Breakdown Chart */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-xs text-slate-400">Aggregating report data...</p>
          </div>
        ) : (
          <>
            {/* Visual Bar Chart */}
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs print:break-inside-avoid">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-500" />
                <span>
                  Hours by {groupBy === "client" ? "Client" : groupBy === "module" ? "Module" : "Status"}
                </span>
              </h3>

              <div className="h-72 w-full">
                {(() => {
                  const chartItems =
                    groupBy === "client"
                      ? timeByClient
                      : groupBy === "module"
                      ? timeByModule
                      : tasksByStatus.map((s) => ({
                          name: s.status,
                          hours: Number((s.minutes / 60).toFixed(1)),
                        }));

                  if (chartItems.length === 0) {
                    return (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        No data available for this period.
                      </div>
                    );
                  }

                  return (
                    <ApexChart
                      type="bar"
                      height={270}
                      series={[
                        {
                          name: "Hours",
                          data: chartItems.map((item) => item.hours),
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
                            columnWidth: "42%",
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
                          categories: chartItems.map((item) => item.name),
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
                  );
                })()}
              </div>
            </div>

            {/* Detailed Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Detailed Group Breakdown
                </h3>
                <span className="text-xs text-slate-500">
                  Report Date: {new Date().toLocaleDateString()}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                      <th className="py-3 px-4 font-semibold">
                        {groupBy === "client" ? "Client Name" : groupBy === "module" ? "Module Name" : "Status"}
                      </th>
                      {groupBy === "module" && (
                        <th className="py-3 px-4 font-semibold">Client</th>
                      )}
                      <th className="py-3 px-4 font-semibold">Tasks Count</th>
                      <th className="py-3 px-4 font-semibold">Total Time</th>
                      <th className="py-3 px-4 font-semibold">Decimal Hours</th>
                      <th className="py-3 px-4 font-semibold">% of Period Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {groupBy === "client" &&
                      timeByClient.slice((tablePage - 1) * 10, tablePage * 10).map((row) => {
                        const pct = summary?.totalMinutes
                          ? ((row.minutes / summary.totalMinutes) * 100).toFixed(1)
                          : "0.0";
                        return (
                          <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                              {row.name}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                              {row.taskCount}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                              {row.formattedTime}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                              {row.hours}h
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs">{pct}%</span>
                                <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-blue-600 rounded-full"
                                    style={{ width: `${Math.min(100, parseFloat(pct))}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {groupBy === "module" &&
                      timeByModule.slice((tablePage - 1) * 10, tablePage * 10).map((row) => {
                        const pct = summary?.totalMinutes
                          ? ((row.minutes / summary.totalMinutes) * 100).toFixed(1)
                          : "0.0";
                        return (
                          <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                              {row.name}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                              {row.clientName}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                              {row.taskCount}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                              {row.formattedTime}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                              {row.hours}h
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs">{pct}%</span>
                                <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-indigo-600 rounded-full"
                                    style={{ width: `${Math.min(100, parseFloat(pct))}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {groupBy === "status" &&
                      tasksByStatus.slice((tablePage - 1) * 10, tablePage * 10).map((row) => {
                        const pct = summary?.totalMinutes
                          ? ((row.minutes / summary.totalMinutes) * 100).toFixed(1)
                          : "0.0";
                        return (
                          <tr key={row.status} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                              {row.status.replace("_", " ")}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                              {row.count}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                              {formatMinutes(row.minutes)}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                              {(row.minutes / 60).toFixed(1)}h
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs">{pct}%</span>
                                <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-600 rounded-full"
                                    style={{ width: `${Math.min(100, parseFloat(pct))}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              {(() => {
                const totalRows =
                  groupBy === "client"
                    ? timeByClient.length
                    : groupBy === "module"
                    ? timeByModule.length
                    : tasksByStatus.length;
                const totalPages = Math.ceil(totalRows / 10);
                if (totalPages <= 1) return null;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-xs text-slate-500">
                    <div>
                      Showing{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {(tablePage - 1) * 10 + 1}
                      </span>
                      –
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {Math.min(tablePage * 10, totalRows)}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {totalRows}
                      </span>{" "}
                      &bull; Page{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {tablePage}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {totalPages}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                        disabled={tablePage <= 1}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                        disabled={tablePage >= totalPages}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
