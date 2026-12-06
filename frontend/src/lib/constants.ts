export const STATUS_LIST = [
  "Pending",
  "In Progress",
  "On Hold",
  "Completed",
  "Cancelled",
] as const;

export type TaskStatusValue = (typeof STATUS_LIST)[number];

export const PROJECT_STATUS_LIST = [
  "Planning",
  "Not Started",
  "In Progress",
  "On Hold",
  "Completed",
  "Cancelled",
] as const;

export type ProjectStatusValue = (typeof PROJECT_STATUS_LIST)[number];

export const PRIORITY_LIST = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
] as const;

export const TIME_PRESET_OPTIONS: { label: string; minutes: number }[] = [
  { label: "0", minutes: 0 },
  { label: "15 Mins", minutes: 15 },
  { label: "30 Mins", minutes: 30 },
  { label: "45 Mins", minutes: 45 },
  { label: "1 Hour", minutes: 60 },
  { label: "1.5 Hours", minutes: 90 },
  { label: "2 Hours", minutes: 120 },
  { label: "2.5 Hours", minutes: 150 },
  { label: "3 Hours", minutes: 180 },
  { label: "3.5 Hours", minutes: 210 },
  { label: "4 Hours", minutes: 240 },
  { label: "4.5 Hours", minutes: 270 },
  { label: "5 Hours", minutes: 300 },
  { label: "6 Hours", minutes: 360 },
  { label: "8 Hours", minutes: 480 },
];

export const STATUS_STYLES: Record<
  string,
  { bg: string; text: string; border: string; dot: string; chartColor: string }
> = {
  Completed: {
    bg: "bg-emerald-100 dark:bg-emerald-950/70",
    text: "text-emerald-800 dark:text-emerald-300",
    border: "border-emerald-300 dark:border-emerald-800",
    dot: "bg-emerald-500",
    chartColor: "#10b981",
  },
  "In Progress": {
    bg: "bg-blue-100 dark:bg-blue-950/70",
    text: "text-blue-800 dark:text-blue-300",
    border: "border-blue-300 dark:border-blue-800",
    dot: "bg-blue-500",
    chartColor: "#3b82f6",
  },
  Pending: {
    bg: "bg-slate-100 dark:bg-slate-800",
    text: "text-slate-700 dark:text-slate-300",
    border: "border-slate-300 dark:border-slate-700",
    dot: "bg-slate-400",
    chartColor: "#94a3b8",
  },
  "On Hold": {
    bg: "bg-amber-100 dark:bg-amber-950/70",
    text: "text-amber-800 dark:text-amber-300",
    border: "border-amber-300 dark:border-amber-800",
    dot: "bg-amber-500",
    chartColor: "#f59e0b",
  },
  Cancelled: {
    bg: "bg-zinc-200 dark:bg-zinc-800",
    text: "text-zinc-700 dark:text-zinc-400",
    border: "border-zinc-300 dark:border-zinc-700",
    dot: "bg-zinc-500",
    chartColor: "#71717a",
  },
};

export const PROJECT_STATUS_STYLES: Record<string, string> = {
  Planning: "bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300",
  "Not Started": "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
  "In Progress": "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
  "On Hold": "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
  Completed: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  Cancelled: "bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
};

export function isDoneStatus(status: string): boolean {
  return status === "Completed";
}

export function isInProgressStatus(status: string): boolean {
  return status === "In Progress";
}

export function isBlockedOrChangesStatus(status: string): boolean {
  return status === "On Hold";
}
