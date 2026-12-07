"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useModalClose } from "@/lib/use-modal-close";
import {
  LayoutDashboard,
  KanbanSquare,
  Building2,
  Layers,
  FileSpreadsheet,
  Settings,
  ChevronLeft,
  X,
  CheckCircle,
  ClipboardCheck,
  Users,
  Network,
  FolderKanban,
  UserPlus,
  ChevronDown,
  TrendingUp,
} from "lucide-react";

interface SidebarProps {
  userRole?: string;
  todayTotalFormatted?: string;
  doneCount?: number;
  totalTasks?: number;
  inProgressCount?: number;
  pendingCount?: number;
  overdueCount?: number;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
}

interface TooltipState {
  label: string;
  sublabel?: string;
  top: number;
  left: number;
}

// Preserve desktop sidebar collapsed state across client-side page navigations
let cachedSidebarCollapsed = true;

export function Sidebar({
  userRole,
  todayTotalFormatted = "0m",
  doneCount = 0,
  totalTasks = 0,
  inProgressCount = 0,
  pendingCount = 0,
  overdueCount = 0,
  mobileOpen: controlledMobileOpen,
  onMobileOpenChange,
}: SidebarProps) {
  const pathname = usePathname();
  // Collapsed by default on desktop
  const [collapsed, setCollapsed] = useState(() => cachedSidebarCollapsed);
  const [progressOpen, setProgressOpen] = useState(false);
  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const mobileOpen = controlledMobileOpen ?? internalMobileOpen;
  const setMobileOpen = onMobileOpenChange ?? setInternalMobileOpen;
  const isExpanded = mobileOpen || !collapsed;
  useModalClose(mobileOpen, () => setMobileOpen(false));

  const showTooltip = (e: React.SyntheticEvent<HTMLElement>, label: string, sublabel?: string) => {
    if (isExpanded) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      label,
      sublabel,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    });
  };

  const hideTooltip = () => setTooltip(null);

  const isAdmin = userRole === "ADMIN";
  const isManagerOrAdmin = userRole === "ADMIN" || userRole === "MANAGER";

  const navSections = [
    {
      label: "MAIN",
      items: [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, show: true },
        { name: "Tasks", href: "/tasks", icon: KanbanSquare, show: true },
        { name: "Projects", href: "/projects", icon: FolderKanban, show: true },
        { name: "Daily Reports", href: "/daily-reports", icon: ClipboardCheck, show: true },
      ],
    },
    {
      label: "MANAGEMENT",
      items: [
        { name: "Employees", href: "/employees", icon: Users, show: isManagerOrAdmin },
        { name: "Assignments", href: "/assignments", icon: UserPlus, show: isManagerOrAdmin },
        { name: "Departments", href: "/departments", icon: Network, show: isAdmin },
        { name: "Clients", href: "/clients", icon: Building2, show: true },
        { name: "Modules", href: "/modules", icon: Layers, show: true },
      ],
    },
    {
      label: "REPORTS",
      items: [
        { name: "Reports & Analytics", href: "/reports", icon: FileSpreadsheet, show: isManagerOrAdmin },
        { name: "Assignment Report", href: "/assignment-report", icon: Users, show: isManagerOrAdmin },
      ],
    },
    {
      label: "SYSTEM",
      items: [{ name: "Settings", href: "/settings", icon: Settings, show: true }],
    },
  ]
    .map((sec) => ({ ...sec, items: sec.items.filter((i) => i.show) }))
    .filter((sec) => sec.items.length > 0);

  const completionPct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

  return (
    <>
      {/* Mobile / Tablet Backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-30 backdrop-blur-xs transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Modern Floating Tooltip Portal (never clipped by nav overflow-y-auto) */}
      {typeof document !== "undefined" && tooltip && !isExpanded
        ? createPortal(
            <div
              role="tooltip"
              style={{ top: tooltip.top, left: tooltip.left }}
              className="fixed -translate-y-1/2 z-[9999] pointer-events-none animate-in fade-in slide-in-from-left-1 duration-150"
            >
              <div className="relative flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold shadow-xl border border-slate-700/80 whitespace-nowrap">
                <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-slate-900 dark:bg-slate-800 border-l border-b border-slate-700/80" />
                <span className="relative z-10">{tooltip.label}</span>
                {tooltip.sublabel && (
                  <span className="relative z-10 text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    {tooltip.sublabel}
                  </span>
                )}
              </div>
            </div>,
            document.body
          )
        : null}

      {/* Sidebar Container */}
      <aside
        aria-label="Primary Navigation"
        className={`fixed lg:relative top-0 bottom-0 left-0 z-40 flex flex-col bg-slate-900 text-slate-200 border-r border-slate-800/90 transition-[width,transform] duration-250 ease-out motion-reduce:transition-none ${
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        } ${mobileOpen ? "translate-x-0 w-64 shadow-2xl" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Modern Center Toggle Button (Desktop) */}
        <button
          type="button"
          onClick={() => {
            hideTooltip();
            setCollapsed((prev) => {
              const next = !prev;
              cachedSidebarCollapsed = next;
              return next;
            });
          }}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:flex items-center justify-center w-6 h-10 rounded-full bg-slate-900/95 border border-slate-700/90 text-slate-300 hover:text-white hover:bg-blue-600 hover:border-blue-500 hover:scale-105 shadow-lg shadow-slate-950/60 ring-2 ring-slate-950/30 transition-all duration-200 cursor-pointer absolute top-1/2 -translate-y-1/2 -right-3 z-50 focus:outline-none focus-visible:ring-blue-500"
        >
          <ChevronLeft
            className={`w-3.5 h-3.5 transition-transform duration-250 ease-out ${
              collapsed ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Top Section: Workspace Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-slate-800/90 shrink-0 transition-all duration-200 ${
            isExpanded ? "px-4 justify-between" : "px-4 justify-between lg:px-0 lg:justify-center"
          }`}
        >
          <Link
            href="/tasks"
            onClick={() => setMobileOpen(false)}
            onMouseEnter={(e) => showTooltip(e, "Daily Tasks", "Home")}
            onMouseLeave={hideTooltip}
            className={`flex items-center min-w-0 focus:outline-none ${
              isExpanded ? "gap-3" : "gap-3 lg:gap-0"
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 grid place-items-center shrink-0 shadow-sm">
              <CheckCircle className="w-5 h-5 text-white" />
            </div>
            <div
              className={`flex flex-col min-w-0 overflow-hidden whitespace-nowrap transition-all duration-200 ${
                isExpanded ? "w-auto opacity-100" : "lg:w-0 lg:opacity-0"
              }`}
            >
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
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Middle Section: Navigation Items (hidden scrollbar, full wheel & touch scrolling) */}
        <nav className="flex-1 py-3 px-2.5 space-y-4 overflow-y-auto overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {navSections.map((section) => (
            <div key={section.label} className="space-y-1">
              <div
                className={`px-3 text-[10px] font-bold tracking-wider text-slate-500 uppercase overflow-hidden whitespace-nowrap transition-all duration-200 ${
                  isExpanded ? "h-4 opacity-100 mb-1" : "lg:h-0 lg:opacity-0 lg:mb-0"
                }`}
              >
                {section.label}
              </div>
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => {
                      hideTooltip();
                      setMobileOpen(false);
                    }}
                    onMouseEnter={(e) => showTooltip(e, item.name)}
                    onMouseLeave={hideTooltip}
                    onFocus={(e) => showTooltip(e, item.name)}
                    onBlur={hideTooltip}
                    aria-label={item.name}
                    className={`flex items-center rounded-xl text-xs sm:text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isActive
                        ? "bg-blue-600/95 text-white font-semibold shadow-xs"
                        : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                    } ${
                      isExpanded
                        ? "px-3 py-2 gap-3"
                        : "px-3 py-2 gap-3 lg:gap-0 lg:justify-center lg:px-0 lg:w-11 lg:h-10 lg:mx-auto"
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? "text-white" : "text-slate-400"
                      }`}
                    />
                    <span
                      className={`truncate whitespace-nowrap transition-all duration-200 ${
                        isExpanded ? "w-auto opacity-100" : "lg:w-0 lg:opacity-0 lg:overflow-hidden"
                      }`}
                    >
                      {item.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Section: Collapsible Progress Card Accordion (closed by default) */}
        <div className="px-2.5 pb-3 pt-2 border-t border-slate-800/90 shrink-0">
          {!isExpanded ? (
            <button
              type="button"
              onClick={() => {
                hideTooltip();
                cachedSidebarCollapsed = false;
                setCollapsed(false);
                setProgressOpen(true);
              }}
              onMouseEnter={(e) =>
                showTooltip(e, "Progress", `${completionPct}% • ${todayTotalFormatted}`)
              }
              onMouseLeave={hideTooltip}
              aria-label="Open progress summary"
              className="hidden lg:flex flex-col items-center justify-center w-11 h-11 mx-auto rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 hover:border-blue-500/40 text-slate-300 select-none cursor-pointer transition-colors"
            >
              <TrendingUp className="w-4 h-4 text-blue-400" />
              <span className="text-[9px] font-mono font-bold text-slate-300 mt-0.5 leading-none">
                {completionPct}%
              </span>
            </button>
          ) : (
            <div className="rounded-xl bg-slate-800/75 border border-slate-700/60 overflow-hidden">
              <button
                type="button"
                aria-expanded={progressOpen}
                onClick={() => setProgressOpen((prev) => !prev)}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-blue-500/15 text-blue-400 grid place-items-center shrink-0">
                    <TrendingUp className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-slate-100 truncate">
                    Progress
                  </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/25">
                    {completionPct}%
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-250 ${
                      progressOpen ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>

              <div
                className={`grid transition-[grid-template-rows,opacity] duration-250 ease-in-out motion-reduce:transition-none ${
                  progressOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="px-3 pb-3 pt-2 border-t border-slate-700/60 space-y-2.5 text-xs">
                    {/* Today's Time */}
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Today&apos;s Time</span>
                        <span className="text-sm font-bold text-white font-mono">
                          {todayTotalFormatted}
                        </span>
                      </div>
                      <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono font-semibold">
                        Active
                      </span>
                    </div>

                    {/* Completion Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 font-medium">Completion</span>
                        <span className="font-mono font-bold text-blue-400">
                          {doneCount}/{totalTasks} ({completionPct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-700/80 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${completionPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Compact 2x2 Task Status Grid */}
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[10px]">
                      <div className="px-2 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/50 flex items-center justify-between">
                        <span className="text-emerald-400 font-medium">Done</span>
                        <span className="font-mono font-bold text-white">{doneCount}</span>
                      </div>
                      <div className="px-2 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/50 flex items-center justify-between">
                        <span className="text-blue-400 font-medium">Active</span>
                        <span className="font-mono font-bold text-white">{inProgressCount}</span>
                      </div>
                      <div className="px-2 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/50 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Pending</span>
                        <span className="font-mono font-bold text-white">{pendingCount}</span>
                      </div>
                      <div className="px-2 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/50 flex items-center justify-between">
                        <span className="text-rose-400 font-medium">Overdue</span>
                        <span className="font-mono font-bold text-white">{overdueCount}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isExpanded && (
            <div className="pt-2.5 text-[10px] text-slate-500 text-center">
              Daily Task Management &bull; v1.0
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
