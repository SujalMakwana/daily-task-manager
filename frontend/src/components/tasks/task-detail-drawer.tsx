"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Clock,
  Calendar,
  Briefcase,
  Layers,
  MessageSquare,
  History,
  Timer,
  Edit2,
  Trash2,
  Plus,
  Send,
  Loader2,
  User as UserIcon,
  Paperclip,
} from "lucide-react";
import { StatusBadge } from "./status-badge";
import { PriorityBadge } from "./priority-badge";
import { TaskWithRelations, TaskStatus, TaskPriority, SessionUser } from "@/lib/types";
import { STATUS_LIST } from "@/lib/constants";
import { formatMinutes } from "@/lib/utils";
import { ThemedTimePicker } from "@/components/ui/date-picker";
import SingleSelect from "@/components/ui/single-select";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { useToast } from "@/components/ui/toast";
import { useModalClose } from "@/lib/use-modal-close";
import { FormInput } from "@/components/ui/form-field";

interface TaskDetailDrawerProps {
  taskId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (task: TaskWithRelations) => void;
  onDeleteSuccess: () => void;
  onTaskUpdated?: () => void;
}

export function TaskDetailDrawer({
  taskId,
  isOpen,
  onClose,
  onEdit,
  onDeleteSuccess,
  onTaskUpdated,
}: TaskDetailDrawerProps) {
  const { success, error } = useToast();
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [task, setTask] = useState<TaskWithRelations | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "timelogs" | "comments" | "activity">("details");

  // Comment state
  const [commentText, setCommentText] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { handleBackdropMouseDown } = useModalClose(isOpen, onClose, showDeleteConfirm);

  // Time log state
  const [showLogModal, setShowLogModal] = useState(false);
  const [logStartTime, setLogStartTime] = useState("");
  const [logEndTime, setLogEndTime] = useState("");
  const [logMinutes, setLogMinutes] = useState("");
  const [logNote, setLogNote] = useState("");
  const [logSubmitting, setLogSubmitting] = useState(false);

  const fetchDetails = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}`);
      if (res.ok) {
        const data = await res.json();
        setTask(data.task);
      }
    } catch {
      error("Error", "Failed to fetch task details");
    } finally {
      setLoading(false);
    }
  }, [taskId, error]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.user && setCurrentUser(d.user))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isOpen && taskId) {
      fetchDetails();
    } else {
      setTask(null);
    }
  }, [isOpen, taskId, fetchDetails]);

  const handleQuickStatusChange = async (newStatus: TaskStatus) => {
    if (!task) return;
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        success("Status Updated", `Task is now ${newStatus}`);
        fetchDetails();
        if (onTaskUpdated) onTaskUpdated();
      }
    } catch {
      error("Error", "Failed to update status");
    }
  };

  const handleQuickPriorityChange = async (newPriority: TaskPriority) => {
    if (!task) return;
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: newPriority }),
      });
      if (res.ok) {
        success("Priority Updated", `Priority set to ${newPriority}`);
        fetchDetails();
        if (onTaskUpdated) onTaskUpdated();
      }
    } catch {
      error("Error", "Failed to update priority");
    }
  };

  const handleQuickDeployChange = async (newDeploy: string) => {
    if (!task) return;
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deploy: newDeploy || null }),
      });
      if (res.ok) {
        success("Deploy Updated", newDeploy ? `Deploy set to ${newDeploy}` : "Deploy cleared");
        fetchDetails();
        if (onTaskUpdated) onTaskUpdated();
      }
    } catch {
      error("Error", "Failed to update deploy status");
    }
  };

  const handleDeleteTask = () => {
    if (!task) return;
    setShowDeleteConfirm(true);
  };

  const confirmDeleteTask = async () => {
    if (!task) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (res.ok) {
        success("Deleted", `Task ${task.taskKey} has been removed.`);
        setShowDeleteConfirm(false);
        onClose();
        onDeleteSuccess();
      } else {
        error("Error", "Failed to delete task");
      }
    } catch {
      error("Error", "Failed to delete task");
    } finally {
      setDeleting(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !commentText.trim()) return;

    setCommentSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: commentText }),
      });
      if (res.ok) {
        setCommentText("");
        success("Comment Added", "Your comment has been posted.");
        fetchDetails();
      } else {
        error("Error", "Failed to post comment");
      }
    } catch {
      error("Error", "Failed to post comment");
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;

    setLogSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/timelogs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: logStartTime || null,
          endTime: logEndTime || null,
          minutes: logMinutes ? parseInt(logMinutes, 10) : undefined,
          note: logNote || null,
        }),
      });

      if (res.ok) {
        success("Time Logged", "Work session recorded.");
        setShowLogModal(false);
        setLogStartTime("");
        setLogEndTime("");
        setLogMinutes("");
        setLogNote("");
        fetchDetails();
        if (onTaskUpdated) onTaskUpdated();
      } else {
        const d = await res.json();
        error("Error", d.error || "Failed to log time");
      }
    } catch {
      error("Error", "Failed to log time");
    } finally {
      setLogSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
    >
      <div className="w-full max-w-xl sm:max-w-2xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col transform transition-transform animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
              {task?.taskKey || "TASK"}
            </span>
            <span className="text-xs text-slate-500">{task?.date}</span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {task && (
              <button
                onClick={() => {
                  onEdit(task);
                  onClose();
                }}
                className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-300 dark:hover:bg-slate-800 rounded-md transition-colors"
                title="Edit task"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            )}
            {task && (
              <button
                onClick={handleDeleteTask}
                className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:bg-slate-800 rounded-md transition-colors"
                title="Delete task"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-md transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {loading && !task ? (
          <div className="flex-1 flex items-center justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : task ? (
          <>
            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Title & Quick Status Bar */}
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                  {task.title}
                </h1>

                {/* Quick Status / Priority Selectors */}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-500 font-medium">Status:</span>
                    <div className="w-[185px]">
                      <SingleSelect
                        options={[...STATUS_LIST]}
                        value={task.status}
                        onChange={(val) => handleQuickStatusChange(String(val) as TaskStatus)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-2.5 py-1 rounded border border-blue-200 dark:border-blue-800 text-xs font-bold font-mono">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Total: {formatMinutes(task.totalMinutes)}</span>
                  </div>
                </div>
              </div>

              {/* Client & Module Info Box */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400 flex items-center gap-1 mb-1">
                    <Briefcase className="w-3 h-3 text-blue-500" />
                    Client
                  </span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    {task.client?.name || "No Client"}
                  </p>
                  <p className="text-[11px] text-slate-500">{task.client?.company}</p>
                </div>

                <div>
                  <span className="text-slate-400 flex items-center gap-1 mb-1">
                    <Layers className="w-3 h-3 text-indigo-500" />
                    Module
                  </span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    {task.module?.name || "None / General"}
                  </p>
                  {task.module?.description && (
                    <p className="text-[11px] text-slate-500 truncate">{task.module.description}</p>
                  )}
                </div>
              </div>

              {/* Description, Progress, Remarks & Approval */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400 block">Due Date</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{task.dueDate || "Not Set"}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400 block">Est. / Actual</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {task.estimatedHours || 0}h / {task.actualHours || Number(((task.totalMinutes || 0) / 60).toFixed(1))}h
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400 block">Progress</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      {task.completionPercentage ?? 0}%
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Description
                  </h3>
                  <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50/50 dark:bg-slate-800/20 p-3.5 rounded-lg border border-slate-200/80 dark:border-slate-800 whitespace-pre-wrap">
                    {task.description || "No description provided."}
                  </div>
                </div>

                {task.employeeRemarks && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
                    <span className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Employee Remarks</span>
                    <p className="text-slate-700 dark:text-slate-300">{task.employeeRemarks}</p>
                  </div>
                )}

                {task.managerComments && (
                  <div className="p-3 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs">
                    <span className="font-bold text-indigo-700 dark:text-indigo-300 block mb-1">Manager Feedback</span>
                    <p className="text-slate-700 dark:text-slate-200">{task.managerComments}</p>
                  </div>
                )}

                {task.attachments && task.attachments.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Paperclip className="w-3.5 h-3.5" /> Attachments
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {task.attachments.map((att, idx) => (
                        <a
                          key={`${att.url}-${idx}`}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-medium hover:underline"
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>{att.name}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Tabs for Details, Time Logs, Comments, History */}
              <div>
                <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4 text-xs font-semibold">
                  <button
                    onClick={() => setActiveTab("details")}
                    className={`pb-2.5 transition-colors relative ${
                      activeTab === "details"
                        ? "text-blue-600 dark:text-blue-400 border-b-2 border-blue-600"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    Time & Dates
                  </button>

                  <button
                    onClick={() => setActiveTab("timelogs")}
                    className={`pb-2.5 transition-colors relative flex items-center gap-1.5 ${
                      activeTab === "timelogs"
                        ? "text-blue-600 dark:text-blue-400 border-b-2 border-blue-600"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>Time Logs ({task.timeLogs?.length || 0})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("comments")}
                    className={`pb-2.5 transition-colors relative flex items-center gap-1.5 ${
                      activeTab === "comments"
                        ? "text-blue-600 dark:text-blue-400 border-b-2 border-blue-600"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Comments ({task.comments?.length || 0})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("activity")}
                    className={`pb-2.5 transition-colors relative flex items-center gap-1.5 ${
                      activeTab === "activity"
                        ? "text-blue-600 dark:text-blue-400 border-b-2 border-blue-600"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>History</span>
                  </button>
                </div>

                {/* Tab 1: Details */}
                {activeTab === "details" && (
                  <div className="pt-4 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <span className="text-slate-400 block mb-1">Scheduled Date</span>
                        <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{task.date}</span>
                        </div>
                      </div>

                      <div>
                        <span className="text-slate-400 block mb-1">Total Time</span>
                        <div className="font-bold text-blue-600 dark:text-blue-400 text-sm font-mono">
                          {formatMinutes(task.totalMinutes)}
                        </div>
                      </div>

                      <div>
                        <span className="text-slate-400 block mb-1">Start Time</span>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {task.startTime || "--:--"}
                        </p>
                      </div>

                      <div>
                        <span className="text-slate-400 block mb-1">End Time</span>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {task.endTime || "--:--"}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 2: Time Logs */}
                {activeTab === "timelogs" && (
                  <div className="pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 font-medium">Logged Sessions</span>
                      <button
                        onClick={() => setShowLogModal(true)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Log Work</span>
                      </button>
                    </div>

                    {showLogModal && (
                      <form
                        onSubmit={handleAddLog}
                        className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 space-y-2 text-xs"
                      >
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          Log Time Session
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="text-[11px] text-slate-500 block mb-0.5">Start</label>
                            <ThemedTimePicker
                              value={logStartTime}
                              onChange={(val) => setLogStartTime(val)}
                              placeholder="Start"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-500 block mb-0.5">End</label>
                            <ThemedTimePicker
                              value={logEndTime}
                              onChange={(val) => setLogEndTime(val)}
                              placeholder="End"
                            />
                          </div>
                          <FormInput
                            label="Mins"
                            labelClassName="text-[11px] text-slate-500 font-normal mb-0.5"
                            type="number"
                            placeholder="30"
                            value={logMinutes}
                            onChange={(e) => setLogMinutes(e.target.value)}
                            className="px-2 py-1 text-xs bg-white dark:bg-slate-900 rounded"
                          />
                        </div>
                        <FormInput
                          type="text"
                          placeholder="What did you work on? (optional)"
                          value={logNote}
                          onChange={(e) => setLogNote(e.target.value)}
                          className="px-2 py-1 text-xs bg-white dark:bg-slate-900 rounded"
                        />
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowLogModal(false)}
                            className="px-2.5 py-1 text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={logSubmitting}
                            className="px-3 py-1 bg-blue-600 text-white rounded font-medium"
                          >
                            {logSubmitting ? "Saving..." : "Save Log"}
                          </button>
                        </div>
                      </form>
                    )}

                    {task.timeLogs && task.timeLogs.length > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {task.timeLogs.map((log) => (
                          <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                            <div>
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {log.note || "Work Session"}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {log.startTime} - {log.endTime || "Now"}
                              </div>
                            </div>
                            <span className="font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded">
                              {formatMinutes(log.minutes)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 py-3 text-center">
                        No time logged yet. Use the timer or click &quot;Log Work&quot;.
                      </p>
                    )}
                  </div>
                )}

                {/* Tab 3: Comments */}
                {activeTab === "comments" && (
                  <div className="pt-4 space-y-4">
                    {/* Add comment form */}
                    <form onSubmit={handleAddComment} className="flex gap-2">
                      <FormInput
                        type="text"
                        containerClassName="flex-1"
                        placeholder="Write a comment or update..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="text-xs"
                      />
                      <button
                        type="submit"
                        disabled={commentSubmitting || !commentText.trim()}
                        className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold"
                      >
                        {commentSubmitting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>Post</span>
                      </button>
                    </form>

                    {/* Comments list */}
                    {task.comments && task.comments.length > 0 ? (
                      <div className="space-y-3">
                        {task.comments.map((c) => (
                          <div
                            key={c.id}
                            className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                <UserIcon className="w-3 h-3 text-blue-500" />
                                {c.userName || "User"}
                              </span>
                              <span className="text-slate-400">
                                {new Date(c.createdAt).toLocaleString(undefined, {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                              {c.text}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 py-3 text-center">
                        No comments yet. Start the conversation!
                      </p>
                    )}
                  </div>
                )}

                {/* Tab 4: Activity History */}
                {activeTab === "activity" && (
                  <div className="pt-4 space-y-2">
                    {task.activities && task.activities.length > 0 ? (
                      <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-2 space-y-3 pl-4 py-1">
                        {task.activities.map((a) => (
                          <div key={a.id} className="relative text-xs">
                            <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-white dark:ring-slate-900" />
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {a.action}
                            </div>
                            <div className="text-slate-600 dark:text-slate-400">{a.details}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {new Date(a.createdAt).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 py-3 text-center">No activity history.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={confirmDeleteTask}
        title={`Delete ${task?.taskKey || "Task"}`}
        description={`Are you sure you want to delete task ${task?.taskKey || ""}? This action cannot be undone.`}
        confirmText="Delete Task"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
