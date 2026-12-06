"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { DailyReportItem, SafeUser, SessionUser } from "@/lib/types";
import { getTodayDateString, formatMinutes } from "@/lib/utils";
import { ThemedDatePicker } from "@/components/ui/date-picker";
import SingleSelect from "@/components/ui/single-select";
import { StatusBadge } from "@/components/tasks/status-badge";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import {
  ClipboardCheck,
  Send,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
  Loader2,
  Calendar,
  FolderKanban,
  Sparkles,
} from "lucide-react";

interface AutoTaskRow {
  id: string;
  taskKey: string;
  title: string;
  projectName: string;
  assignedDate: string;
  dueDate?: string | null;
  priority: string;
  status: string;
  completionPercentage: number;
  totalMinutes: number;
  actualHours: number;
}

interface AutoReportPayload {
  employee: SafeUser | null;
  date: string;
  assignedOnDate: AutoTaskRow[];
  workedOnDate: AutoTaskRow[];
  completedOnDate: AutoTaskRow[];
  inProgress: AutoTaskRow[];
  pending: AutoTaskRow[];
  onHold: AutoTaskRow[];
  overdue: AutoTaskRow[];
  projectSummary: {
    projectName: string;
    totalTasks: number;
    completedCount: number;
    inProgressCount: number;
    pendingCount: number;
    totalMinutes: number;
  }[];
  totalMinutes: number;
  totalHours: number;
}

export default function DailyReportsPage() {
  const { success, error } = useToast();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [employees, setEmployees] = useState<SafeUser[]>([]);

  const [autoReport, setAutoReport] = useState<AutoReportPayload | null>(null);
  const [submission, setSubmission] = useState<DailyReportItem | null>(null);
  const [history, setHistory] = useState<DailyReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [challenges, setChallenges] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Manager review modal
  const [reviewingReport, setReviewingReport] = useState<DailyReportItem | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const isManagerOrAdmin = user?.role === "ADMIN" || user?.role === "MANAGER";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, usersRes, histRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/users"),
        fetch("/api/daily-reports"),
      ]);
      let current: SessionUser | null = null;
      if (meRes.ok) {
        const me = await meRes.json();
        current = me.user || null;
        setUser(current);
      }
      if (usersRes.ok) {
        const ud = await usersRes.json();
        setEmployees(ud.users || []);
      }
      if (histRes.ok) {
        const hd = await histRes.json();
        setHistory(hd.reports || []);
      }

      const targetUser = selectedEmployeeId || (current?.id ? String(current.id) : "");
      const params = new URLSearchParams({ date: selectedDate });
      if (targetUser) params.set("userId", targetUser);

      const autoRes = await fetch(`/api/daily-reports/auto?${params.toString()}`);
      if (autoRes.ok) {
        const ad = await autoRes.json();
        setAutoReport(ad.autoReport || null);
        setSubmission(ad.submission || null);
        setChallenges(ad.submission?.challenges || "");
        setRemarks(ad.submission?.remarks || "");
      }
    } catch {
      error("Error", "Failed to load automatic daily report");
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedEmployeeId, error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(
        submission ? `/api/daily-reports/${submission.id}` : "/api/daily-reports",
        {
          method: submission ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: selectedDate,
            challenges: challenges.trim(),
            remarks: remarks.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");
      success(
        submission ? "Report Updated" : "Daily Report Confirmed",
        `Saved automatic daily report for ${selectedDate}`
      );
      loadData();
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Could not save daily report");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingReport) return;
    setSavingReview(true);
    try {
      const res = await fetch(`/api/daily-reports/${reviewingReport.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          managerFeedback: feedbackText.trim(),
          status: "REVIEWED",
        }),
      });
      if (!res.ok) throw new Error("Failed to save review");
      success("Review Saved", `Feedback added for ${reviewingReport.userName}`);
      setReviewingReport(null);
      setFeedbackText("");
      loadData();
    } catch {
      error("Error", "Could not save manager feedback");
    } finally {
      setSavingReview(false);
    }
  };

  const renderTaskSection = (title: string, rows: AutoTaskRow[], badgeColor: string) => {
    if (rows.length === 0) return null;
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">{title}</h3>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${badgeColor}`}>
            {rows.length}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-3 font-semibold">Task</th>
                <th className="py-2.5 px-3 font-semibold">Project</th>
                <th className="py-2.5 px-3 font-semibold">Assigned / Due</th>
                <th className="py-2.5 px-3 font-semibold">Priority</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Progress</th>
                <th className="py-2.5 px-3 font-semibold text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 px-3">
                    <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400 mr-1.5">
                      {t.taskKey}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{t.title}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{t.projectName}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                    {t.assignedDate} {t.dueDate ? `→ ${t.dueDate}` : ""}
                  </td>
                  <td className="py-2.5 px-3">
                    <PriorityBadge priority={t.priority as "LOW" | "MEDIUM" | "HIGH" | "URGENT"} />
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-blue-600 dark:text-blue-400">
                    {t.completionPercentage}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                    {formatMinutes(t.totalMinutes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const isViewingSelf = !selectedEmployeeId || selectedEmployeeId === String(user?.id);
  const hasAnyActivity =
    autoReport &&
    (autoReport.assignedOnDate.length > 0 ||
      autoReport.workedOnDate.length > 0 ||
      autoReport.completedOnDate.length > 0 ||
      autoReport.inProgress.length > 0 ||
      autoReport.pending.length > 0 ||
      autoReport.onHold.length > 0 ||
      autoReport.overdue.length > 0);

  return (
    <AppShell>
      <div className="w-full space-y-6">
        {/* Header + Date / Employee Selector */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ClipboardCheck className="w-6 h-6 text-blue-600" />
              <span>Automatic Daily Work Report</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Generated automatically from your real task records, status history, and logged hours.</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-40">
              <ThemedDatePicker
                value={selectedDate}
                onChange={(v) => setSelectedDate(v || getTodayDateString())}
                compact
              />
            </div>

            {isManagerOrAdmin && employees.length > 0 && (
              <div className="w-56">
                <SingleSelect
                  options={[
                    { value: "", label: `My Report (${user?.name || "Me"})` },
                    ...employees
                      .filter((emp) => String(emp.id) !== String(user?.id))
                      .map((emp) => ({
                        value: String(emp.id),
                        label: `${emp.name} (${emp.role})`,
                      })),
                  ]}
                  value={selectedEmployeeId}
                  onChange={(val) => setSelectedEmployeeId(String(val))}
                  isSearch
                  placeholder="Select Employee..."
                  selectStyle="py-1.5 text-xs"
                />
              </div>
            )}

            {submission ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>{submission.status === "REVIEWED" ? "Reviewed" : "Confirmed"}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4" />
                <span>Pending Confirmation</span>
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <p className="text-xs text-slate-400">Generating report from task activity...</p>
          </div>
        ) : autoReport ? (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {[
                { label: "Assigned", val: autoReport.assignedOnDate.length, color: "text-slate-900 dark:text-slate-100" },
                { label: "Worked On", val: autoReport.workedOnDate.length, color: "text-blue-600 dark:text-blue-400" },
                { label: "Completed", val: autoReport.completedOnDate.length, color: "text-emerald-600 dark:text-emerald-400" },
                { label: "In Progress", val: autoReport.inProgress.length, color: "text-indigo-600 dark:text-indigo-400" },
                { label: "Pending", val: autoReport.pending.length, color: "text-slate-600 dark:text-slate-300" },
                { label: "On Hold", val: autoReport.onHold.length, color: "text-amber-600 dark:text-amber-400" },
                { label: "Overdue", val: autoReport.overdue.length, color: "text-rose-600 dark:text-rose-400" },
                { label: "Hours", val: `${autoReport.totalHours}h`, color: "text-blue-600 dark:text-blue-400" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs text-center"
                >
                  <span className="text-[11px] text-slate-500 block">{stat.label}</span>
                  <span className={`text-lg font-bold font-mono ${stat.color}`}>{stat.val}</span>
                </div>
              ))}
            </div>

            {/* Project-Wise Summary */}
            {autoReport.projectSummary.length > 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-blue-500" />
                  <span>Project-wise Summary ({autoReport.employee?.name || user?.name} &bull; {selectedDate})</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {autoReport.projectSummary.map((ps) => (
                    <div
                      key={ps.projectName}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between"
                    >
                      <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">{ps.projectName}</p>
                        <p className="text-[11px] text-slate-500">
                          {ps.completedCount} done &bull; {ps.inProgressCount} active &bull; {ps.pendingCount} pending
                        </p>
                      </div>
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                        {formatMinutes(ps.totalMinutes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Categorized Auto Task Tables */}
            {hasAnyActivity ? (
              <div className="space-y-4">
                {renderTaskSection(
                  "Completed on Selected Date",
                  autoReport.completedOnDate,
                  "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                )}
                {renderTaskSection(
                  "Worked On During Selected Date",
                  autoReport.workedOnDate,
                  "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300"
                )}
                {renderTaskSection(
                  "Assigned on Selected Date",
                  autoReport.assignedOnDate,
                  "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                )}
                {renderTaskSection(
                  "Currently In Progress",
                  autoReport.inProgress,
                  "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300"
                )}
                {renderTaskSection(
                  "Pending Tasks (Carry Forward)",
                  autoReport.pending,
                  "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                )}
                {renderTaskSection(
                  "On Hold Tasks",
                  autoReport.onHold,
                  "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                )}
                {renderTaskSection(
                  "Overdue Tasks",
                  autoReport.overdue,
                  "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                )}
              </div>
            ) : (
              <div className="p-10 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400 space-y-1">
                <Calendar className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-700" />
                <p className="font-semibold text-slate-600 dark:text-slate-300">
                  No task activity recorded for {selectedDate}
                </p>
                <p>Tasks created, updated, or completed on this date will appear here automatically.</p>
              </div>
            )}

            {/* Confirm / Optional Remarks Form (only when viewing own report) */}
            {isViewingSelf && (
              <form
                onSubmit={handleConfirmSubmit}
                className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {submission ? `Confirmed Report Remarks (${selectedDate})` : `Confirm Daily Report (${selectedDate})`}
                  </h3>
                  <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {autoReport.totalHours}h auto-calculated
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Blockers / Challenges (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={challenges}
                      onChange={(e) => setChallenges(e.target.value)}
                      placeholder="Any dependencies or blockers faced today..."
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg resize-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Additional Remarks (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="General summary or notes for your manager..."
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg resize-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>{submission ? "Update Confirmed Report" : "Confirm & Submit Report"}</span>
                  </button>
                </div>
              </form>
            )}
          </>
        ) : null}

        {/* Submitted Reports History */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Confirmed Daily Reports History ({history.length})
            </h2>
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No confirmed daily reports yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.map((r) => (
                <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                        {r.date}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                        {r.userName}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">{r.totalHours}h</span>
                    </div>
                    {r.remarks && <p className="text-xs text-slate-600 dark:text-slate-300">{r.remarks}</p>}
                    {r.managerFeedback && (
                      <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                        Manager Feedback: {r.managerFeedback}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        r.status === "REVIEWED"
                          ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {r.status}
                    </span>
                    <button
                      onClick={() => {
                        setSelectedDate(r.date);
                        setSelectedEmployeeId(r.userId);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      View Auto Report
                    </button>
                    {isManagerOrAdmin && (
                      <button
                        onClick={() => {
                          setReviewingReport(r);
                          setFeedbackText(r.managerFeedback || "");
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Review</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manager Review Modal */}
        {reviewingReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Review Report &bull; {reviewingReport.userName} ({reviewingReport.date})
              </h3>
              <form onSubmit={handleSaveReview} className="space-y-4">
                <textarea
                  rows={4}
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Add manager feedback..."
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewingReport(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingReview}
                    className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingReview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save &amp; Mark Reviewed</span>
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
