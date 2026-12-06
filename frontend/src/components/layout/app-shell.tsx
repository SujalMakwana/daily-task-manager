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

export function AppShell({ children }: AppShellProps) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<TaskWithRelations | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);
  const [todayTotalMinutes, setTodayTotalMinutes] = useState<number>(0);
  const [doneCount, setDoneCount] = useState<number>(0);
  const [totalTasks, setTotalTasks] = useState<number>(0);
  const [inProgressCount, setInProgressCount] = useState<number>(0);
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
        setUser(meData.user || null);
      }

      if (repRes.ok) {
        const repData = await repRes.json();
        setTodayTotalMinutes(repData.summary?.todayMinutes || 0);
        setDoneCount(repData.summary?.doneCount || 0);
        setTotalTasks(repData.summary?.totalTasks || 0);
        setInProgressCount(repData.summary?.inProgressCount || 0);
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
