"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { TaskModal } from "@/components/tasks/task-modal";
import { TaskDetailDrawer } from "@/components/tasks/task-detail-drawer";
import { ToastProvider } from "@/components/ui/toast";
import { ThemeProvider } from "@/components/theme-provider";
import { SessionUser, TaskWithRelations } from "@/lib/types";
import { formatMinutes } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
}

interface CachedStats {
  todayTotalMinutes: number;
  doneCount: number;
  totalTasks: number;
  inProgressCount: number;
}

// Module-level cache prevents sidebar role icons & stats from flickering during page navigation
let cachedUser: SessionUser | null = null;
let cachedStats: CachedStats = {
  todayTotalMinutes: 0,
  doneCount: 0,
  totalTasks: 0,
  inProgressCount: 0,
};

export function clearAppShellCache() {
  cachedUser = null;
  cachedStats = {
    todayTotalMinutes: 0,
    doneCount: 0,
    totalTasks: 0,
    inProgressCount: 0,
  };
}

export function AppShell({ children }: AppShellProps) {
  const [user, setUser] = useState<SessionUser | null>(() => cachedUser);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<TaskWithRelations | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);
  const [todayTotalMinutes, setTodayTotalMinutes] = useState<number>(() => cachedStats.todayTotalMinutes);
  const [doneCount, setDoneCount] = useState<number>(() => cachedStats.doneCount);
  const [totalTasks, setTotalTasks] = useState<number>(() => cachedStats.totalTasks);
  const [inProgressCount, setInProgressCount] = useState<number>(() => cachedStats.inProgressCount);
  const [refreshKey, setRefreshKey] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Fetch current user and workspace stats
  const fetchSessionAndStats = useCallback(async () => {
    try {
      const [meRes, repRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/reports?period=all"),
      ]);

      if (meRes.ok) {
        const meData = await meRes.json();
        cachedUser = meData.user || null;
        setUser(cachedUser);
      }

      if (repRes.ok) {
        const repData = await repRes.json();
        const nextStats: CachedStats = {
          todayTotalMinutes: repData.summary?.todayMinutes || 0,
          doneCount: repData.summary?.doneCount || 0,
          totalTasks: repData.summary?.totalTasks || 0,
          inProgressCount: repData.summary?.inProgressCount || 0,
        };
        cachedStats = nextStats;
        setTodayTotalMinutes(nextStats.todayTotalMinutes);
        setDoneCount(nextStats.doneCount);
        setTotalTasks(nextStats.totalTasks);
        setInProgressCount(nextStats.inProgressCount);
      }
    } catch {
      // offline or unauth
    }
  }, []);

  useEffect(() => {
    fetchSessionAndStats();
  }, [fetchSessionAndStats, refreshKey]);

  const handleDataRefresh = () => {
    setRefreshKey((k) => k + 1);
  };

  const handleOpenCreate = () => {
    setTaskToEdit(null);
    setIsCreateOpen(true);
  };

  const handleEditTask = (task: TaskWithRelations) => {
    setTaskToEdit(task);
    setIsCreateOpen(true);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      {/* Sidebar */}
      <Sidebar
        userRole={user?.role}
        todayTotalFormatted={formatMinutes(todayTotalMinutes)}
        doneCount={doneCount}
        totalTasks={totalTasks}
        inProgressCount={inProgressCount}
        mobileOpen={mobileMenuOpen}
        onMobileOpenChange={setMobileMenuOpen}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <Topbar
          user={user}
          onOpenCreateTask={handleOpenCreate}
          onDataRefresh={handleDataRefresh}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Scrollable Main View */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Global Create / Edit Task Modal */}
      <TaskModal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setTaskToEdit(null);
        }}
        onSuccess={handleDataRefresh}
        taskToEdit={taskToEdit}
      />

      {/* Global Task Detail Drawer */}
      <TaskDetailDrawer
        taskId={detailTaskId}
        isOpen={detailTaskId !== null}
        onClose={() => setDetailTaskId(null)}
        onEdit={handleEditTask}
        onDeleteSuccess={() => {
          setDetailTaskId(null);
          handleDataRefresh();
        }}
        onTaskUpdated={handleDataRefresh}
      />
    </div>
  );
}
