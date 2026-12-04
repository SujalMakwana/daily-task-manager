"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/ui/toast";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { SessionUser } from "@/lib/types";
import {
  User,
  Lock,
  Moon,
  Sun,
  Shield,
  Database,
  CheckCircle2,
  Loader2,
  Laptop,
} from "lucide-react";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { success, error } = useToast();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [seeding, setSeeding] = useState(false);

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

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSavingProfile(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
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
        method: "PUT",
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

  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleReSeed = () => {
    setShowResetConfirm(true);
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
      <div className="max-w-4xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Account & System Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage your personal profile, security credentials, and app preferences.
          </p>
        </div>

        {/* Section 1: Profile Information */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <User className="w-4 h-4 text-blue-500" />
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Profile Information
            </h2>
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
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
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
                className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800/50 border rounded-lg text-sm text-slate-500 cursor-not-allowed"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-500">Assigned Role:</span>
              <span className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                <Shield className="w-3 h-3" />
                {user?.role || "MEMBER"}
              </span>
            </div>

            <button
              type="submit"
              disabled={savingProfile || !name.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Name</span>
            </button>
          </form>
        </div>

        {/* Section 2: Security & Password */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Lock className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Change Password
            </h2>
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
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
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
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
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
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm dark:text-slate-100"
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

        {/* Section 3: Appearance & Theme */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Sun className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Appearance & Theme
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`p-3.5 rounded-xl border flex flex-col items-center gap-2 transition-all ${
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
              className={`p-3.5 rounded-xl border flex flex-col items-center gap-2 transition-all ${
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
              className={`p-3.5 rounded-xl border flex flex-col items-center gap-2 transition-all ${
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

        {/* Section 4: Demo Data Management */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Database className="w-4 h-4 text-blue-500" />
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Demo Data & Database Seeding
            </h2>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reset or populate your database with sample Jira tasks, clients (Acme Corp, Starlight, FinPulse), modules, and live time records.
          </p>

          <button
            onClick={handleReSeed}
            disabled={seeding}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5 text-blue-500" />}
            <span>{seeding ? "Seeding Database..." : "Reset to Sample Demo Data"}</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
}
