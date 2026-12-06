"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Clock,
  Calendar,
  Briefcase,
  Layers,
  Loader2,
  FolderKanban,
  User as UserIcon,
  Paperclip,
  Trash2,
} from "lucide-react";
import { Client } from "@/db/schema";
import {
  TaskWithRelations,
  TaskStatus,
  TaskPriority,
  SafeUser,
  DepartmentItem,
  ProjectItem,
  ModuleWithStats,
  TaskAttachment,
  SessionUser,
} from "@/lib/types";
import { STATUS_LIST, PRIORITY_LIST, TIME_PRESET_OPTIONS } from "@/lib/constants";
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
  const [uploading, setUploading] = useState(false);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [clientsError, setClientsError] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [modules, setModules] = useState<ModuleWithStats[]>([]);
  const [loadingModules, setLoadingModules] = useState(false);
  const [modulesError, setModulesError] = useState<string | null>(null);
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [eligibleUsers, setEligibleUsers] = useState<SafeUser[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const initializedKeyRef = useRef<string | null>(null);

  const [date, setDate] = useState(getTodayDateString());
  const [startDate, setStartDate] = useState(getTodayDateString());
  const [dueDate, setDueDate] = useState("");
  const [clientId, setClientId] = useState<string>("");
  const [projectId, setProjectId] = useState<string>("");
  const [moduleId, setModuleId] = useState<string>("");
  const [departmentId, setDepartmentId] = useState<string>("");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("Pending");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [minutes, setMinutes] = useState<number>(0);
  const [estimatedHours, setEstimatedHours] = useState<string>("0");
  const [completionPercentage, setCompletionPercentage] = useState<number>(0);
  const [employeeRemarks, setEmployeeRemarks] = useState("");
  const [managerComments, setManagerComments] = useState("");
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);

  const isManagerOrAdmin = currentUser?.role === "ADMIN" || currentUser?.role === "MANAGER";

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [meRes, projectsRes, usersRes, deptsRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/projects"),
          fetch("/api/users"),
          fetch("/api/departments"),
        ]);
        if (meRes.ok) {
          const me = await meRes.json();
          setCurrentUser(me.user || null);
        }
        if (projectsRes.ok) {
          const pData = await projectsRes.json();
          setProjects(pData.projects || []);
        }
        if (usersRes.ok) {
          const uData = await usersRes.json();
          setUsers(uData.users || []);
        }
        if (deptsRes.ok) {
          const dData = await deptsRes.json();
          setDepartments(dData.departments || []);
        }
      } catch {
        console.error("Failed to load metadata");
      }
    };
    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  // STEP 2: When Project changes, load ONLY clients assigned to that project
  useEffect(() => {
    if (!isOpen) return;
    if (!projectId) {
      setClients([]);
      setClientsError(null);
      setClientId("");
      setModules([]);
      setModulesError(null);
      setModuleId("");
      return;
    }
    let active = true;
    setLoadingClients(true);
    setClientsError(null);
    fetch(`/api/projects/${projectId}/clients`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to load project clients");
        return data;
      })
      .then((data) => {
        if (!active) return;
        const projClients: Client[] = data.clients || [];
        setClients(projClients);
        setClientId((prev) =>
          prev && projClients.some((c) => String(c.id) === String(prev)) ? prev : ""
        );
      })
      .catch((err: unknown) => {
        if (active) {
          setClients([]);
          setClientsError(err instanceof Error ? err.message : "Failed to load project clients");
        }
      })
      .finally(() => {
        if (active) setLoadingClients(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, isOpen]);

  // STEP 4: When Project & Client are selected, load ONLY modules assigned to that client within the project
  useEffect(() => {
    if (!isOpen) return;
    if (!projectId || !clientId) {
      setModules([]);
      setModulesError(null);
      setModuleId("");
      return;
    }
    let active = true;
    setLoadingModules(true);
    setModulesError(null);
    fetch(`/api/projects/${projectId}/clients/${clientId}/modules`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to load client modules");
        return data;
      })
      .then((data) => {
        if (!active) return;
        const projMods: ModuleWithStats[] = (data.modules || []).filter(
          (m: ModuleWithStats) => m.isActive !== false
        );
        setModules(projMods);
        setModuleId((prev) =>
          prev && projMods.some((m) => String(m.id) === String(prev)) ? prev : ""
        );
      })
      .catch((err: unknown) => {
        if (active) {
          setModules([]);
          setModulesError(err instanceof Error ? err.message : "Failed to load client modules");
        }
      })
      .finally(() => {
        if (active) setLoadingModules(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, clientId, isOpen]);

  // STEP 5: Load eligible employees for selected project (and client/module when selected)
  useEffect(() => {
    if (!isOpen || !isManagerOrAdmin) return;
    if (!projectId) {
      setEligibleUsers(users);
      return;
    }
    let active = true;
    setLoadingEmployees(true);
    const params = new URLSearchParams();
    if (clientId) params.set("clientId", clientId);
    if (moduleId) params.set("moduleId", moduleId);
    const qs = params.toString();
    fetch(`/api/projects/${projectId}/employees${qs ? `?${qs}` : ""}`)
      .then((res) => (res.ok ? res.json() : { employees: users }))
      .then((data) => {
        if (!active) return;
        const list: SafeUser[] = data.employees || [];
        // Keep taskToEdit's existing assignee visible when editing historical tasks
        if (
          taskToEdit?.assignee &&
          !list.some((u) => String(u.id) === String(taskToEdit.assignee?.id))
        ) {
          list.push(taskToEdit.assignee);
        }
        setEligibleUsers(list);
      })
      .catch(() => {
        if (active) setEligibleUsers(users);
      })
      .finally(() => {
        if (active) setLoadingEmployees(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, clientId, moduleId, isOpen, isManagerOrAdmin, users, taskToEdit]);

  // Initialize form fields ONLY once per modal open / taskToEdit change (never wipe user edits on async metadata loads)
  useEffect(() => {
    if (!isOpen) {
      initializedKeyRef.current = null;
      return;
    }
    const openKey = taskToEdit ? `edit:${taskToEdit.id}` : "create";
    if (initializedKeyRef.current === openKey) return;
    initializedKeyRef.current = openKey;

    if (taskToEdit) {
      setDate(taskToEdit.date || getTodayDateString());
      setStartDate(taskToEdit.startDate || taskToEdit.date || getTodayDateString());
      setDueDate(taskToEdit.dueDate || "");
      setProjectId(taskToEdit.projectId ? String(taskToEdit.projectId) : "");
      setClientId(taskToEdit.clientId ? String(taskToEdit.clientId) : "");
      setModuleId(taskToEdit.moduleId ? String(taskToEdit.moduleId) : "");
      setDepartmentId(taskToEdit.departmentId ? String(taskToEdit.departmentId) : "");
      setAssigneeId(taskToEdit.assigneeId ? String(taskToEdit.assigneeId) : "");
      setTitle(taskToEdit.title || "");
      setDescription(taskToEdit.description || "");
      setStatus((taskToEdit.status as TaskStatus) || "Pending");
      setPriority((taskToEdit.priority as TaskPriority) || "MEDIUM");
      setMinutes(taskToEdit.totalMinutes || 0);
      setEstimatedHours(String(taskToEdit.estimatedHours ?? 0));
      setCompletionPercentage(taskToEdit.completionPercentage ?? 0);
      setEmployeeRemarks(taskToEdit.employeeRemarks || "");
      setManagerComments(taskToEdit.managerComments || "");
      setAttachments(taskToEdit.attachments || []);
    } else {
      setDate(getTodayDateString());
      setStartDate(getTodayDateString());
      setDueDate("");
      setProjectId("");
      setClientId("");
      setModuleId("");
      setDepartmentId("");
      setAssigneeId(currentUser?.id ? String(currentUser.id) : "");
      setTitle("");
      setDescription("");
      setStatus(initialStatus || "Pending");
      setPriority("MEDIUM");
      setMinutes(0);
      setEstimatedHours("0");
      setCompletionPercentage(0);
      setEmployeeRemarks("");
      setManagerComments("");
      setAttachments([]);
    }
  }, [taskToEdit, isOpen, initialStatus, currentUser]);

  // Default assigneeId in create mode once currentUser loads if still empty
  useEffect(() => {
    if (isOpen && !taskToEdit && !assigneeId && currentUser?.id) {
      setAssigneeId(String(currentUser.id));
    }
  }, [isOpen, taskToEdit, assigneeId, currentUser]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      error("File Too Large", "Maximum attachment size is 5MB.");
      return;
    }
    setUploading(true);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, dataBase64 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setAttachments((prev) => [...prev, data.attachment]);
      success("Uploaded", `Attached ${file.name}`);
    } catch (err: unknown) {
      error("Upload Failed", err instanceof Error ? err.message : "Could not upload file");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      error("Validation Error", "Task title is required");
      return;
    }
    if (!projectId) {
      error("Validation Error", "Please select a project");
      return;
    }
    if (clients.length > 0 && !clientId) {
      error("Validation Error", "Please select a client assigned to this project");
      return;
    }
    if (projectId && clients.length === 0 && !loadingClients) {
      error("Validation Error", "No clients have been assigned to this project.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        date,
        startDate: startDate || date,
        dueDate: dueDate || null,
        projectId: projectId || null,
        clientId: clientId ? (/^\d+$/.test(clientId) ? parseInt(clientId, 10) : clientId) : null,
        moduleId: moduleId ? (/^\d+$/.test(moduleId) ? parseInt(moduleId, 10) : moduleId) : null,
        departmentId: departmentId || null,
        ...(isManagerOrAdmin && assigneeId ? { assigneeId } : {}),
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
        totalMinutes: minutes,
        estimatedHours: Number(estimatedHours) || 0,
        actualHours: Number((minutes / 60).toFixed(2)),
        completionPercentage: Number(completionPercentage) || 0,
        employeeRemarks: employeeRemarks.trim() || null,
        ...(isManagerOrAdmin ? { managerComments: managerComments.trim() || null } : {}),
        attachments,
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
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
            {taskToEdit ? `Edit Task (${taskToEdit.taskKey})` : "Add Task"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 inline-flex items-center justify-center shrink-0 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Assigned Date, Start Date & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>Assigned Date</span> <span className="text-rose-500">*</span>
              </label>
              <ThemedDatePicker value={date} onChange={(val) => setDate(val)} required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-500" />
                <span>Start Date</span>
              </label>
              <ThemedDatePicker value={startDate} onChange={(val) => setStartDate(val)} isClearable />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-rose-500" />
                <span>Due Date</span>
              </label>
              <ThemedDatePicker value={dueDate} onChange={(val) => setDueDate(val)} isClearable placeholder="Optional due date" />
            </div>
          </div>

          {/* Project & Client */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-blue-500" />
                <span>Project</span> <span className="text-rose-500">*</span>
              </label>
              <SingleSelect
                options={[
                  { value: "", label: "Select project..." },
                  ...projects.map((p) => ({ value: p.id, label: `${p.projectKey} • ${p.name}` })),
                ]}
                value={projectId}
                onChange={(val) => {
                  setProjectId(String(val));
                  setClientId("");
                  setModuleId("");
                }}
                isSearch
                placeholder="Select project..."
                selectStyle="py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                <span>Client</span> <span className="text-rose-500">*</span>
                {loadingClients && <Loader2 className="w-3 h-3 animate-spin text-blue-500 ml-1" />}
              </label>
              <SingleSelect
                options={[
                  {
                    value: "",
                    label: !projectId
                      ? "Select a project first..."
                      : loadingClients
                      ? "Loading clients..."
                      : clients.length === 0
                      ? "No clients have been assigned to this project."
                      : "-- Select client --",
                  },
                  ...clients.map((c) => ({ value: String(c.id), label: c.name })),
                ]}
                value={clientId}
                onChange={(val) => {
                  setClientId(String(val));
                  setModuleId("");
                }}
                disabled={!projectId || loadingClients || clients.length === 0}
                isSearch
                placeholder={
                  !projectId
                    ? "Select a project first..."
                    : loadingClients
                    ? "Loading clients..."
                    : clients.length === 0
                    ? "No clients have been assigned to this project."
                    : "Select client..."
                }
                selectStyle="py-2 text-sm"
              />
              {clientsError && (
                <p className="mt-1 text-[11px] text-rose-500">{clientsError}</p>
              )}
              {!loadingClients && !clientsError && projectId && clients.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                  No clients have been assigned to this project.
                </p>
              )}
            </div>
          </div>

          {/* Department & Assignee (Manager/Admin) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Department
              </label>
              <SingleSelect
                options={[
                  { value: "", label: "-- All / None --" },
                  ...departments.map((d) => ({ value: d.id, label: d.name })),
                ]}
                value={departmentId}
                onChange={(val) => setDepartmentId(String(val))}
                placeholder="-- All / None --"
                selectStyle="py-2 text-sm"
              />
            </div>

            {isManagerOrAdmin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 text-blue-500" />
                  <span>Assign To</span>
                  {loadingEmployees && <Loader2 className="w-3 h-3 animate-spin text-blue-500 ml-1" />}
                </label>
                <SingleSelect
                  options={[
                    { value: "", label: "-- Self / Unassigned --" },
                    ...eligibleUsers.map((u) => ({ value: String(u.id), label: `${u.name} (${u.role})` })),
                  ]}
                  value={assigneeId}
                  onChange={(val) => setAssigneeId(String(val))}
                  disabled={loadingEmployees}
                  isSearch
                  placeholder={loadingEmployees ? "Loading employees..." : "Select employee..."}
                  selectStyle="py-2 text-sm"
                />
              </div>
            )}
          </div>

          {/* Task Title & Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Task Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Enter concise task title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Work Summary / Description
            </label>
            <textarea
              rows={2}
              placeholder="Detailed work description or instructions..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-100 resize-none"
            />
          </div>

          {/* Priority, Status & Module */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Priority
              </label>
              <SingleSelect
                options={PRIORITY_LIST.map((p) => ({ value: p.value, label: p.label }))}
                value={priority}
                onChange={(val) => setPriority(String(val) as TaskPriority)}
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-500" />
                <span>Project Module</span>
                {loadingModules && <Loader2 className="w-3 h-3 animate-spin text-indigo-500 ml-1" />}
              </label>
              <SingleSelect
                options={[
                  {
                    value: "",
                    label: !projectId
                      ? "Select a project first..."
                      : !clientId
                      ? "Select a client first..."
                      : loadingModules
                      ? "Loading modules..."
                      : modules.length === 0
                      ? "No modules have been assigned to this client in this project."
                      : "-- Optional / General --",
                  },
                  ...modules.map((m) => ({
                    value: String(m.id),
                    label: m.moduleCode ? `${m.moduleCode} • ${m.name}` : m.name,
                  })),
                ]}
                value={moduleId}
                onChange={(val) => setModuleId(String(val))}
                disabled={!projectId || !clientId || loadingModules || modules.length === 0}
                isSearch
                placeholder={
                  !projectId
                    ? "Select a project first..."
                    : !clientId
                    ? "Select a client first..."
                    : loadingModules
                    ? "Loading modules..."
                    : modules.length === 0
                    ? "No modules have been assigned to this client in this project."
                    : "Select module..."
                }
                selectStyle="py-2 text-sm font-medium"
              />
              {modulesError && (
                <p className="mt-1 text-[11px] text-rose-500">{modulesError}</p>
              )}
              {!loadingModules && !modulesError && projectId && clientId && modules.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                  No modules have been assigned to this client in this project.
                </p>
              )}
            </div>
          </div>

          {/* Estimated Hours, Actual Time & Completion % */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Estimated Hours
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-500" />
                <span>Actual Time</span>
              </label>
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
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Completion: {completionPercentage}%
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={completionPercentage}
                onChange={(e) => setCompletionPercentage(Number(e.target.value))}
                className="w-full accent-blue-600 mt-2"
              />
            </div>
          </div>

          {/* Remarks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Employee Remarks
              </label>
              <textarea
                rows={2}
                value={employeeRemarks}
                onChange={(e) => setEmployeeRemarks(e.target.value)}
                placeholder="Progress notes or blockers..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            {isManagerOrAdmin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Manager Comments
                </label>
                <textarea
                  rows={2}
                  value={managerComments}
                  onChange={(e) => setManagerComments(e.target.value)}
                  placeholder="Feedback for employee..."
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
            )}
          </div>

          {/* Supporting Attachments */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-slate-500" />
              <span>Supporting Documents (max 5MB)</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5" />}
                <span>{uploading ? "Uploading..." : "Attach File"}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
              </label>

              {attachments.map((att, idx) => (
                <span
                  key={`${att.url}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-xs"
                >
                  <a href={att.url} target="_blank" rel="noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[160px]">
                    {att.name}
                  </a>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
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
