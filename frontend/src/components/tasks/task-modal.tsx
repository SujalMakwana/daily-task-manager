"use client";

import React, { useState, useEffect } from "react";
import { X, Clock, Calendar, Briefcase, Layers, Loader2, Rocket } from "lucide-react";
import { Client, Module } from "@/db/schema";
import { TaskWithRelations, TaskStatus } from "@/lib/types";
import { DEPLOY_LIST, STATUS_LIST, TIME_PRESET_OPTIONS } from "@/lib/constants";
import { getTodayDateString } from "@/lib/utils";
import { ThemedDatePicker } from "@/components/ui/date-picker";
import SingleSelect from "@/components/ui/single-select";
import { useToast } from "@/components/ui/toast";

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  taskToEdit?: TaskWithRelations | null;
  initialStatus?: TaskStatus;
}

export function TaskModal({ isOpen, onClose, onSuccess, taskToEdit, initialStatus }: TaskModalProps) {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [modules, setModules] = useState<Module[]>([]);

  // Exact 7 fields: Date, Client, Module, Task, Deploy, Status, Time
  const [date, setDate] = useState(getTodayDateString());
  const [clientId, setClientId] = useState<string>("");
  const [moduleId, setModuleId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [deploy, setDeploy] = useState<string>("");
  const [status, setStatus] = useState<TaskStatus>("Pending");
  const [minutes, setMinutes] = useState<number>(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [clientsRes, modulesRes] = await Promise.all([
          fetch("/api/clients"),
          fetch("/api/modules"),
        ]);
        if (clientsRes.ok) {
          const cData = await clientsRes.json();
          setClients(cData.clients || []);
        }
        if (modulesRes.ok) {
          const mData = await modulesRes.json();
          setModules(mData.modules || []);
        }
      } catch {
        console.error("Failed to load clients/modules");
      }
    };
    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  useEffect(() => {
    if (taskToEdit) {
      setDate(taskToEdit.date || getTodayDateString());
      setClientId(String(taskToEdit.clientId || ""));
      setModuleId(taskToEdit.moduleId ? String(taskToEdit.moduleId) : "");
      setTitle(taskToEdit.title || "");
      setDeploy(taskToEdit.deploy || "");
      setStatus((taskToEdit.status as TaskStatus) || "Pending");
      setMinutes(taskToEdit.totalMinutes || 0);
    } else {
      setDate(getTodayDateString());
      if (clients.length > 0 && !clientId) {
        setClientId(String(clients[0].id));
      }
      setModuleId("");
      setTitle("");
      setDeploy("");
      setStatus(initialStatus || "Pending");
      setMinutes(0);
    }
  }, [taskToEdit, isOpen, clients, initialStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      error("Validation Error", "Task is required");
      return;
    }
    if (!clientId) {
      error("Validation Error", "Please select a client");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        date,
        clientId: /^\d+$/.test(clientId) ? parseInt(clientId, 10) : clientId,
        moduleId: moduleId ? (/^\d+$/.test(moduleId) ? parseInt(moduleId, 10) : moduleId) : null,
        title: title.trim(),
        deploy: deploy || null,
        status,
        totalMinutes: minutes,
      };

      const url = taskToEdit ? `/api/tasks/${taskToEdit.id}` : "/api/tasks";
      const method = taskToEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save task");
      }

      success(
        taskToEdit ? "Task Updated" : "Task Created",
        taskToEdit ? `Updated ${taskToEdit.taskKey}` : `Created task ${data.task?.taskKey || ""}`
      );

      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save task";
      error("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const isPreset = TIME_PRESET_OPTIONS.some((o) => o.minutes === minutes);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
            {taskToEdit ? `Edit Task (${taskToEdit.taskKey})` : "Add Task"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Date</span> <span className="text-rose-500">*</span>
            </label>
            <ThemedDatePicker
              value={date}
              onChange={(val) => setDate(val)}
              required
            />
          </div>

          {/* Client & Module */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-blue-500" />
                <span>Client</span> <span className="text-rose-500">*</span>
              </label>
              <SingleSelect
                options={clients.map((c) => ({ value: String(c.id), label: c.name }))}
                value={clientId}
                onChange={(val) => setClientId(String(val))}
                isSearch
                placeholder="Select client..."
                selectStyle="py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-500" />
                <span>Module</span>
              </label>
              <SingleSelect
                options={[
                  { value: "", label: "Select module..." },
                  ...modules.map((m) => ({ value: String(m.id), label: m.name })),
                ]}
                value={moduleId}
                onChange={(val) => setModuleId(String(val))}
                isSearch
                placeholder="Select module..."
                selectStyle="py-2 text-sm"
              />
            </div>
          </div>

          {/* Task */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Task <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              placeholder="Enter task description..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-100 resize-none"
            />
          </div>

          {/* Deploy & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Rocket className="w-3.5 h-3.5 text-emerald-500" />
                <span>Deploy</span>
              </label>
              <SingleSelect
                options={[
                  { value: "", label: "-- Not Set --" },
                  ...DEPLOY_LIST.map((d) => ({ value: d, label: d })),
                ]}
                value={deploy}
                onChange={(val) => setDeploy(String(val))}
                placeholder="-- Not Set --"
                selectStyle="py-2 text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <SingleSelect
                options={[...STATUS_LIST]}
                value={status}
                onChange={(val) => setStatus(String(val) as TaskStatus)}
                selectStyle="py-2 text-sm font-medium"
              />
            </div>
          </div>

          {/* Time */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-500" />
              <span>Time</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SingleSelect
                options={[
                  ...(!isPreset ? [{ value: "custom", label: `Custom (${minutes} mins)` }] : []),
                  ...TIME_PRESET_OPTIONS.map((opt) => ({ value: String(opt.minutes), label: opt.label })),
                ]}
                value={isPreset ? String(minutes) : "custom"}
                onChange={(val) => {
                  if (val !== "custom") {
                    setMinutes(Number(val) || 0);
                  }
                }}
                selectStyle="py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                step="5"
                placeholder="Or enter minutes..."
                value={minutes}
                onChange={(e) => setMinutes(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{taskToEdit ? "Save Changes" : "Add Task"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
