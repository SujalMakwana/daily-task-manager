"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Moon,
  Sun,
  Database,
  LogOut,
  User as UserIcon,
  Clock,
  Square,
  Sparkles,
  ChevronDown,
  Menu,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/ui/toast";
import { SessionUser, TaskWithRelations } from "@/lib/types";

interface TopbarProps {
  user: SessionUser | null;
  onOpenCreateTask?: () => void;
  onDataRefresh?: () => void;
  onOpenMobileMenu?: () => void;
}

export function Topbar({ user, onOpenCreateTask, onDataRefresh, onOpenMobileMenu }: TopbarProps) {
  const router = useRouter();
  const { theme, setTheme, isDark } = useTheme();
  const { success, error, info } = useToast();
  const [activeRunningTask, setActiveRunningTask] = useState<TaskWithRelations | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Timer polling removed (no live start/stop timer needed)

  const handleStopActiveTimer = async () => {
    if (!activeRunningTask) return;
    try {
      const res = await fetch(`/api/tasks/${activeRunningTask.id}/timer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "stop" }),
      });
      if (res.ok) {
        success("Timer Stopped", `Stopped tracking for ${activeRunningTask.taskKey}`);
        setActiveRunningTask(null);
        if (onDataRefresh) onDataRefresh();
      }
    } catch {
      error("Error", "Could not stop timer");
    }
  };

  const handleSeedData = async () => {
    setIsSeeding(true);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        success("Sample Data Loaded", "Database re-seeded with sample clients, modules, and tasks!");
        if (onDataRefresh) onDataRefresh();
        router.refresh();
      } else {
        error("Seed Failed", data.error);
      }
    } catch {
      error("Seed Failed", "Could not complete database seed.");
    } finally {
      setIsSeeding(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      info("Logged Out", "See you next time!");
      router.push("/login");
      router.refresh();
    } catch {
      router.push("/login");
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/tasks?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push("/tasks");
    }
  };

  return (
    <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-6 transition-colors">
      <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0 max-w-md">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <form onSubmit={handleSearchSubmit} className="relative w-full min-w-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search tasks (TSK-..., title, description)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-100 dark:bg-slate-800/80 border border-transparent focus:border-blue-500 dark:focus:border-blue-500 rounded-md focus:outline-none text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 transition-all"
          />
        </form>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Active Timer Pill if running */}
        {activeRunningTask && (
          <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 px-2.5 py-1 rounded-full text-xs animate-pulse">
            <Clock className="w-3.5 h-3.5 text-rose-600" />
            <span className="font-semibold">{activeRunningTask.taskKey}</span>
            <span className="hidden md:inline text-rose-600 dark:text-rose-400">Timer Running</span>
            <button
              onClick={handleStopActiveTimer}
              title="Stop current timer"
              className="p-1 hover:bg-rose-200 dark:hover:bg-rose-900 rounded-full transition-colors"
            >
              <Square className="w-3 h-3 fill-rose-600 text-rose-600" />
            </button>
          </div>
        )}

        {/* + Create Task Modal Trigger */}
        {onOpenCreateTask && (
          <button
            onClick={onOpenCreateTask}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-2.5 sm:px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Create</span>
          </button>
        )}

        {/* Dark / Light Mode Toggle */}
        <button
          onClick={() => setTheme(isDark ? "light" : "dark")}
          title="Toggle Theme"
          className="p-2 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
        </button>

        {/* User Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-blue-500/30 transition-all focus:outline-none"
          >
            {user?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-7 h-7 rounded-full object-cover border border-slate-300 dark:border-slate-700"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold uppercase">
                {user?.name ? user.name.slice(0, 2) : "U"}
              </div>
            )}
            <span className="hidden md:block text-xs font-semibold text-slate-700 dark:text-slate-200">
              {user?.name || "User"}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
          </button>

          {showUserMenu && (
            <div
              className="absolute right-0 mt-2 w-52 rounded-lg bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
              onMouseLeave={() => setShowUserMenu(false)}
            >
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-700/80">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {user?.name || "Alex Morgan"}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user?.email || "alex@acme.org"}
                </p>
                <span className="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                  {user?.role || "ADMIN"}
                </span>
              </div>

              <Link
                href="/settings"
                onClick={() => setShowUserMenu(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5 text-slate-500" />
                <span>Account Settings</span>
              </Link>

              <button
                onClick={() => {
                  setShowUserMenu(false);
                  handleSeedData();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors text-left"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Reset Demo Data</span>
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />

              <button
                onClick={() => {
                  setShowUserMenu(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors text-left font-medium"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
