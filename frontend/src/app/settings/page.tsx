"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/ui/toast";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import SingleSelect from "@/components/ui/single-select";
import { SessionUser } from "@/lib/types";
import {
  User,
  Lock,
  Moon,
  Sun,
  Shield,
  ShieldCheck,
  Database,
  Loader2,
  Laptop,
  Users,
  Search,
  UserCheck,
  UserCog,
  Download,
  History,
} from "lucide-react";

type SettingsTab = "profile" | "security" | "appearance" | "users" | "system";

interface WorkspaceUser {
  id: number | string;
  name: string;
  email: string;
  role: "ADMIN" | "MANAGER" | "EMPLOYEE" | "MEMBER";
  avatarUrl?: string | null;
}

interface AuditLogItem {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  details: string;
  createdAt: string;
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { success, error } = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Jira-style User Management state
  const [workspaceUsers, setWorkspaceUsers] = useState<WorkspaceUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [updatingRoleId, setUpdatingRoleId] = useState<string | number | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const isAdmin = user?.role === "ADMIN";

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          setName(data.user.name);
        }
      })
      .catch(() => {});
  }, []);

  const fetchWorkspaceUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        setWorkspaceUsers(data.users || []);
      }
    } catch {
      error("Error", "Failed to load workspace members");
    } finally {
      setLoadingUsers(false);
    }
  }, [error]);

  useEffect(() => {
    if (activeTab === "users" && isAdmin) {
      fetchWorkspaceUsers();
    }
    if (activeTab === "system" && isAdmin) {
      setLoadingAudit(true);
      fetch("/api/audit-logs?limit=30")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.logs && setAuditLogs(d.logs))
        .catch(() => {})
        .finally(() => setLoadingAudit(false));
    }
  }, [activeTab, isAdmin, fetchWorkspaceUsers]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSavingProfile(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        success("Profile Updated", "Your display name was changed.");
      } else {
        const data = await res.json();
        error("Error", data.error || "Failed to update profile");
      }
    } catch {
      error("Error", "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      error("Mismatch", "New passwords do not match");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      if (res.ok) {
        success("Password Changed", "Your password has been updated.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        const data = await res.json();
        error("Error", data.error || "Failed to change password");
      }
    } catch {
      error("Error", "Failed to change password");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRoleChange = async (targetUser: WorkspaceUser, newRole: "ADMIN" | "MANAGER" | "EMPLOYEE") => {
    if (!isAdmin || targetUser.role === newRole) return;
    setUpdatingRoleId(targetUser.id);
    try {
      const res = await fetch(`/api/users/${targetUser.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        error("Permission Denied", data.error || "Could not update user role");
        return;
      }

      setWorkspaceUsers((prev) =>
        prev.map((u) => (String(u.id) === String(targetUser.id) ? { ...u, role: newRole } : u))
      );
      success("Role Updated", `${targetUser.name} is now ${newRole}.`);
    } catch {
      error("Error", "Failed to update user role");
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const confirmReSeed = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      if (res.ok) {
        success("Database Reset", "Database re-initialized with your client & module lists.");
        setShowResetConfirm(false);
      } else {
        error("Error", "Failed to reset database.");
      }
    } catch {
      error("Error", "Failed to reset database.");
    } finally {
      setSeeding(false);
    }
  };

  const navItems: { id: SettingsTab; label: string; icon: React.ElementType; adminOnly?: boolean }[] = [
    { id: "profile", label: "Profile", icon: User },
    { id: "security", label: "Security", icon: Lock },
    { id: "appearance", label: "Appearance", icon: Sun },
    { id: "users", label: "User Management", icon: Users, adminOnly: true },
    { id: "system", label: "System & Data", icon: Database, adminOnly: true },
  ];

  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  const filteredUsers = workspaceUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const adminCount = workspaceUsers.filter((u) => u.role === "ADMIN").length;
  const memberCount = workspaceUsers.filter((u) => u.role === "MEMBER").length;

  return (
    <AppShell>
      <ConfirmModal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={confirmReSeed}
        title="Reset Database"
        description="Are you sure? This will clear all tasks and reset clients & modules to the initial lists."
        confirmText="Reset Database"
        variant="warning"
        loading={seeding}
      />

      <div className="w-full space-y-6">
        {/* Jira-style Settings Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span>Workspace</span>
              <span>/</span>
              <span className="text-blue-600 dark:text-blue-400 font-semibold">Settings</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Workspace &amp; Account Settings
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Manage your personal profile, security, theme preferences, and workspace access.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            <span className="text-slate-500">Signed in as</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {user?.name || "User"}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[10px] ${
                isAdmin
                  ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {isAdmin ? <ShieldCheck className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
              {user?.role || "MEMBER"}
            </span>
          </div>
        </div>

        {/* Jira-style Two-Column Settings Layout */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Navigation (Horizontal scroll on mobile, sidebar on desktop) */}
          <aside className="lg:w-60 shrink-0">
            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200/80 dark:border-blue-800/60 shadow-2xs"
                        : "text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-blue-600 dark:text-blue-400" : ""}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Content Panel */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* TAB 1: PROFILE */}
            {activeTab === "profile" && (
              <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-blue-600 text-white grid place-items-center font-bold text-sm uppercase shadow-xs shrink-0 leading-none tracking-tight select-none">
                      {user?.name ? user.name.slice(0, 2) : "U"}
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                        Profile Information
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Update your display name and review your workspace role.
                      </p>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-lg text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Email Address (Read-only)
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user?.email || ""}
                      className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-500 cursor-not-allowed"
                    />
                  </div>

                  <div className="flex items-center gap-2 text-xs pt-1">
                    <span className="font-semibold text-slate-500">Workspace Role:</span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full ${
                        isAdmin
                          ? "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                      {user?.role || "MEMBER"}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile || !name.trim()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Changes</span>
                  </button>
                </form>
              </div>
            )}

            {/* TAB 2: SECURITY */}
            {activeTab === "security" && (
              <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-500" />
                    <span>Security &amp; Password</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Keep your account secure with a strong password.
                  </p>
                </div>

                <form onSubmit={handleUpdatePassword} className="space-y-4 max-w-lg text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat new password"
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingPassword || !currentPassword || !newPassword}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Update Password</span>
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: APPEARANCE */}
            {activeTab === "appearance" && (
              <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Appearance &amp; Theme</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Choose how Daily Task Tracker looks on your device.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg">
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`p-4 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                      theme === "light"
                        ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-600 font-bold shadow-xs"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <Sun className="w-5 h-5 text-amber-500" />
                    <span className="text-xs">Light Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`p-4 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                      theme === "dark"
                        ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 font-bold shadow-xs"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <Moon className="w-5 h-5 text-indigo-400" />
                    <span className="text-xs">Dark Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme("system")}
                    className={`p-4 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                      theme === "system"
                        ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-600 font-bold shadow-xs"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <Laptop className="w-5 h-5 text-slate-400" />
                    <span className="text-xs">System Match</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: JIRA-STYLE USER MANAGEMENT (ADMIN ONLY) */}
            {activeTab === "users" && isAdmin && (
              <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-500" />
                      <span>User Management &amp; Access</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isAdmin
                        ? "Manage workspace members and grant or revoke Admin access."
                        : "View workspace team members. Only Workspace Admins can change user roles."}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold">
                      {adminCount} {adminCount === 1 ? "Admin" : "Admins"}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      {memberCount} {memberCount === 1 ? "Member" : "Members"}
                    </span>
                  </div>
                </div>

                {/* Search */}
                <div className="relative max-w-sm">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users by name or email..."
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {loadingUsers ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                    <p className="text-xs text-slate-400">Loading workspace directory...</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                          <th className="py-3 px-4 font-semibold">User</th>
                          <th className="py-3 px-4 font-semibold">Email</th>
                          <th className="py-3 px-4 font-semibold">Role</th>
                          {isAdmin && <th className="py-3 px-4 font-semibold text-right">Access Control</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {filteredUsers.map((u) => {
                          const isCurrentUser = u.email === user?.email;
                          const isTargetAdmin = u.role === "ADMIN";
                          const isBusy = String(updatingRoleId) === String(u.id);

                          return (
                            <tr key={`${u.role}-${u.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className={`w-8 h-8 rounded-full grid place-items-center text-xs font-bold uppercase shrink-0 leading-none tracking-tight select-none ${
                                      isTargetAdmin
                                        ? "bg-indigo-600 text-white"
                                        : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                                    }`}
                                  >
                                    {u.name.slice(0, 2)}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                      {u.name}
                                      {isCurrentUser && (
                                        <span className="ml-1.5 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                                          (You)
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{u.email}</td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    isTargetAdmin
                                      ? "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300"
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                  }`}
                                >
                                  {isTargetAdmin ? (
                                    <ShieldCheck className="w-3 h-3" />
                                  ) : (
                                    <UserCheck className="w-3 h-3" />
                                  )}
                                  {u.role}
                                </span>
                              </td>
                              {isAdmin && (
                                <td className="py-3 px-4 text-right">
                                  <div className="w-32 ml-auto text-left">
                                    <SingleSelect
                                      disabled={isBusy || isCurrentUser}
                                      options={["EMPLOYEE", "MANAGER", "ADMIN"]}
                                      value={u.role === "MEMBER" ? "EMPLOYEE" : u.role}
                                      onChange={(val) =>
                                        handleRoleChange(u, String(val) as "ADMIN" | "MANAGER" | "EMPLOYEE")
                                      }
                                      isSearch
                                      selectStyle="py-1 text-xs font-semibold"
                                    />
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}

                        {filteredUsers.length === 0 && (
                          <tr>
                            <td colSpan={isAdmin ? 4 : 3} className="py-8 text-center text-xs text-slate-400">
                              No users match your search.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: SYSTEM, BACKUP & AUDIT LOGS (ADMIN ONLY) */}
            {activeTab === "system" && isAdmin && (
              <div className="space-y-6">
                <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Database className="w-4 h-4 text-blue-500" />
                      <span>Database Backup &amp; Seeding</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Export a full JSON backup of all company data or reset sample lists.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="/api/backup"
                      download
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Database Backup (JSON)</span>
                    </a>
                  </div>
                </div>

                <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <History className="w-4 h-4 text-indigo-500" />
                      <span>Recent Security &amp; Audit Logs</span>
                    </h2>
                  </div>

                  {loadingAudit ? (
                    <div className="py-8 flex justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                    </div>
                  ) : auditLogs.length === 0 ? (
                    <p className="text-xs text-slate-400">No audit events recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-80 overflow-y-auto">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-blue-600 dark:text-blue-400 mr-2">
                              {log.action}
                            </span>
                            <span className="text-slate-800 dark:text-slate-200 font-medium">
                              {log.details}
                            </span>
                            <p className="text-[11px] text-slate-400">
                              By {log.actorName} ({log.actorRole})
                            </p>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
