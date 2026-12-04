import React from "react";
import { CheckSquare, Bug, Bookmark, Zap } from "lucide-react";

interface IssueTypeBadgeProps {
  issueType?: string | null;
  showLabel?: boolean;
}

const ISSUE_CONFIG: Record<
  string,
  { label: string; icon: React.ElementType; color: string; bg: string }
> = {
  TASK: {
    label: "Task",
    icon: CheckSquare,
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/70",
  },
  BUG: {
    label: "Bug",
    icon: Bug,
    color: "text-rose-600 dark:text-rose-400",
    bg: "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70",
  },
  STORY: {
    label: "Story",
    icon: Bookmark,
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70",
  },
  IMPROVEMENT: {
    label: "Improvement",
    icon: Zap,
    color: "text-purple-600 dark:text-purple-400",
    bg: "bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-purple-800/70",
  },
};

export function IssueTypeBadge({ issueType = "TASK", showLabel = false }: IssueTypeBadgeProps) {
  const key = (issueType || "TASK").toUpperCase();
  const cfg = ISSUE_CONFIG[key] || ISSUE_CONFIG.TASK;
  const Icon = cfg.icon;

  if (!showLabel) {
    return (
      <span title={cfg.label} className={`inline-flex items-center justify-center ${cfg.color}`}>
        <Icon className="w-3.5 h-3.5" />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-semibold ${cfg.bg} ${cfg.color}`}
    >
      <Icon className="w-3 h-3" />
      <span>{cfg.label}</span>
    </span>
  );
}
