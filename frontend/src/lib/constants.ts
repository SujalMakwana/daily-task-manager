export const CLIENT_LIST = [
  "All Client",
  "Test",
  "FMX Test",
  "FMX",
  "Brigade",
  "Raheja",
  "Oberoi",
  "NTT",
  "Sify",
  "Godrej",
  "CBRE",
  "Pulse",
  "Abante",
  "DLF",
  "Sony",
  "Empower",
  "Bennett",
  "Pheonix",
  "RDBPTP",
  "Impetus",
  "GT",
  "Leela",
  "ISS",
  "SGGSC",
  "Virdis",
  "Alembic",
  "Bharti",
  "Retailer",
  "Yashobhoomi",
  "SGGSCIT",
  "Jio",
  "Vertiv",
  "JSW",
  "Marriott",
  "Kimbal",
  "Tapadia",
] as const;

export const MODULE_LIST = [
  "Workpermit",
  "Hoto",
  "Old-Incident",
  "VMS",
  "Gatepass",
  "MOC",
  "PCC",
  "PAC",
  "Capex Tracker",
  "Amenities",
  "Docuement-Center",
  "Asset-Dashboard",
  "CAN",
  "Footfall",
  "Appointment",
  "SMS",
  "Inspection",
  "All Modules",
  "Mail-Room",
  "Old-Workpermit",
] as const;

export const STATUS_LIST = [
  "Pending",
  "In Progress",
  "Completed",
  "On Hold",
  "On Next Day",
  "Cancelled",
  "BE Changes Needed",
  "Completed Previous Day Task",
  "In Progress Previous Day Task",
  "Server Changes Needed",
] as const;

export type TaskStatusValue = (typeof STATUS_LIST)[number];

export const DEPLOY_LIST = [
  "Tested In Prod",
  "Tested In Dev",
  "Test In Local",
  "Code Pushed In Prod",
  "Code Pushed In Dev",
  "Code Not Pushed",
  "Discussed",
  "Data-Entry",
] as const;

export type DeployValue = (typeof DEPLOY_LIST)[number];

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
  "Completed Previous Day Task": {
    bg: "bg-teal-100 dark:bg-teal-950/70",
    text: "text-teal-800 dark:text-teal-300",
    border: "border-teal-300 dark:border-teal-800",
    dot: "bg-teal-500",
    chartColor: "#14b8a6",
  },
  "In Progress": {
    bg: "bg-blue-100 dark:bg-blue-950/70",
    text: "text-blue-800 dark:text-blue-300",
    border: "border-blue-300 dark:border-blue-800",
    dot: "bg-blue-500",
    chartColor: "#3b82f6",
  },
  "In Progress Previous Day Task": {
    bg: "bg-sky-100 dark:bg-sky-950/70",
    text: "text-sky-800 dark:text-sky-300",
    border: "border-sky-300 dark:border-sky-800",
    dot: "bg-sky-500",
    chartColor: "#0ea5e9",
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
  "On Next Day": {
    bg: "bg-indigo-100 dark:bg-indigo-950/70",
    text: "text-indigo-800 dark:text-indigo-300",
    border: "border-indigo-300 dark:border-indigo-800",
    dot: "bg-indigo-500",
    chartColor: "#6366f1",
  },
  Cancelled: {
    bg: "bg-zinc-200 dark:bg-zinc-800",
    text: "text-zinc-700 dark:text-zinc-400",
    border: "border-zinc-300 dark:border-zinc-700",
    dot: "bg-zinc-500",
    chartColor: "#71717a",
  },
  "BE Changes Needed": {
    bg: "bg-rose-100 dark:bg-rose-950/70",
    text: "text-rose-800 dark:text-rose-300",
    border: "border-rose-300 dark:border-rose-800",
    dot: "bg-rose-500",
    chartColor: "#f43f5e",
  },
  "Server Changes Needed": {
    bg: "bg-purple-100 dark:bg-purple-950/70",
    text: "text-purple-800 dark:text-purple-300",
    border: "border-purple-300 dark:border-purple-800",
    dot: "bg-purple-500",
    chartColor: "#a855f7",
  },
};

export function isDoneStatus(status: string): boolean {
  return status === "Completed" || status === "Completed Previous Day Task";
}

export function isInProgressStatus(status: string): boolean {
  return status === "In Progress" || status === "In Progress Previous Day Task";
}

export function isBlockedOrChangesStatus(status: string): boolean {
  return (
    status === "On Hold" ||
    status === "BE Changes Needed" ||
    status === "Server Changes Needed"
  );
}
