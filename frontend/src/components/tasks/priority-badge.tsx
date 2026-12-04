import React from "react";
import { TaskPriority } from "@/lib/types";
import { ChevronsUp, ChevronUp, Equal, ChevronDown } from "lucide-react";

interface PriorityBadgeProps {
  priority: TaskPriority | string;
  className?: string;
  showText?: boolean;
}

export function PriorityBadge({ priority, className = "", showText = true }: PriorityBadgeProps) {
  switch (priority) {
    case "URGENT":
      return (
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 ${className}`}
          title="Urgent Priority"
        >
          <ChevronsUp className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          {showText && <span>Urgent</span>}
        </span>
      );
    case "HIGH":
      return (
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 ${className}`}
          title="High Priority"
        >
          <ChevronUp className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          {showText && <span>High</span>}
        </span>
      );
    case "MEDIUM":
      return (
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 ${className}`}
          title="Medium Priority"
        >
          <Equal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          {showText && <span>Medium</span>}
        </span>
      );
    case "LOW":
      return (
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 ${className}`}
          title="Low Priority"
        >
          <ChevronDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          {showText && <span>Low</span>}
        </span>
      );
    default:
      return (
        <span className={`text-xs text-slate-500 ${className}`}>
          {priority}
        </span>
      );
  }
}
