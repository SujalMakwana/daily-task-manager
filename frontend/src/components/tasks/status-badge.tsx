import React from "react";
import { TaskStatus } from "@/lib/types";
import { STATUS_STYLES } from "@/lib/constants";
import {
  CheckCircle2,
  Clock,
  AlertOctagon,
  CircleDot,
  PauseCircle,
  CalendarArrowUp,
  XCircle,
  Wrench,
} from "lucide-react";

interface StatusBadgeProps {
  status: TaskStatus | string;
  className?: string;
  showIcon?: boolean;
}

function getStatusIcon(status: string) {
  switch (status) {
    case "Completed":
    case "Completed Previous Day Task":
      return CheckCircle2;
    case "In Progress":
    case "In Progress Previous Day Task":
      return Clock;
    case "On Hold":
      return PauseCircle;
    case "On Next Day":
      return CalendarArrowUp;
    case "Cancelled":
      return XCircle;
    case "BE Changes Needed":
    case "Server Changes Needed":
      return Wrench;
    case "Pending":
      return CircleDot;
    default:
      return AlertOctagon;
  }
}

export function StatusBadge({ status, className = "", showIcon = true }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] || STATUS_STYLES["Pending"];
  const Icon = getStatusIcon(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap ${style.bg} ${style.text} ${style.border} ${className}`}
    >
      {showIcon && <Icon className="w-3 h-3 shrink-0" />}
      <span>{status}</span>
    </span>
  );
}
