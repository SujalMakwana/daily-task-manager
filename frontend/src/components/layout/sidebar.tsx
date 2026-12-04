"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  KanbanSquare,
  Building2,
  Layers,
  FileSpreadsheet,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  CheckCircle,
} from "lucide-react";

interface SidebarProps {
  todayTotalFormatted?: string;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
}

export function Sidebar({
  todayTotalFormatted = "0m",
  mobileOpen: controlledMobileOpen,
  onMobileOpenChange,
}: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  const mobileOpen = controlledMobileOpen ?? internalMobileOpen;
  const setMobileOpen = onMobileOpenChange ?? setInternalMobileOpen;

  const navigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Tasks", href: "/tasks", icon: KanbanSquare },
    { name: "Clients", href: "/clients", icon: Building2 },
    { name: "Modules", href: "/modules", icon: Layers },
    { name: "Reports", href: "/reports", icon: FileSpreadsheet },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <>
      {/* Mobile Toggle Button */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="lg:hidden fixed bottom-4 left-4 z-40 bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-colors"
        aria-label="Toggle menu"
      >
        {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-30 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 flex flex-col bg-slate-900 text-slate-200 border-r border-slate-800 transition-all duration-300 ${
          collapsed ? "lg:w-20" : "lg:w-64"
        } ${mobileOpen ? "translate-x-0 w-64" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Workspace Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-slate-800 ${
            collapsed ? "px-4 justify-between lg:px-2 lg:justify-center lg:gap-1" : "px-4 justify-between"
          }`}
        >
          <Link
            href="/tasks"
            className="flex items-center gap-3 min-w-0 focus:outline-none"
            onClick={() => setMobileOpen(false)}
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0 shadow-md">
              <CheckCircle className="w-5 h-5 text-white" />
            </div>
            <div className={`flex flex-col min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
              <span className="font-bold text-sm tracking-tight text-white truncate">
                Daily Tasks
              </span>
              <span className="text-[10px] text-slate-400 font-medium truncate">
                Task &amp; Time Tracker
              </span>
            </div>
          </Link>

          {/* Mobile close button */}
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Desktop collapse toggle */}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? item.name : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  isActive
                    ? "bg-blue-600 text-white font-semibold shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                } ${collapsed ? "lg:justify-center lg:px-2" : ""}`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Daily Time Stat Widget in Sidebar */}
        <div
          className={`p-3 mx-2 mb-3 bg-slate-800/60 rounded-xl border border-slate-700/60 text-xs ${
            collapsed ? "lg:hidden" : ""
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span>Today&apos;s Time</span>
            <span className="text-[10px] text-blue-400 font-mono font-semibold">Active</span>
          </div>
          <div className="text-lg font-bold text-white tracking-tight">{todayTotalFormatted}</div>
          <div className="mt-1.5 h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full w-3/4"></div>
          </div>
        </div>

        {/* Footer info */}
        <div
          className={`p-3 border-t border-slate-800 text-[11px] text-slate-400 text-center ${
            collapsed ? "lg:hidden" : ""
          }`}
        >
          Daily Task Management &bull; v1.0
        </div>
      </aside>
    </>
  );
}
