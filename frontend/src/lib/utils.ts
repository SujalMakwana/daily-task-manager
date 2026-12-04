import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats integer minutes into Jira-like "2h 30m" format
 */
export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || minutes === 0) {
    return "0m";
  }
  const isNegative = minutes < 0;
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;

  let str = "";
  if (hours > 0 && mins > 0) {
    str = `${hours}h ${mins}m`;
  } else if (hours > 0) {
    str = `${hours}h`;
  } else {
    str = `${mins}m`;
  }

  return isNegative ? `-${str}` : str;
}

/**
 * Calculates minutes between two "HH:MM" 24h strings
 */
export function calculateMinutesFromTimes(startTime?: string | null, endTime?: string | null): number {
  if (!startTime || !endTime) return 0;
  
  const [startH, startM] = startTime.split(":").map(Number);
  const [endH, endM] = endTime.split(":").map(Number);
  
  if (isNaN(startH) || isNaN(startM) || isNaN(endH) || isNaN(endM)) return 0;
  
  const startTotal = startH * 60 + startM;
  const endTotal = endH * 60 + endM;
  
  const diff = endTotal - startTotal;
  return diff >= 0 ? diff : diff + 24 * 60; // handle overnight if needed
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  return now.toISOString().split("T")[0];
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Formats YYYY-MM-DD into "17 Sep 2026" like the daily task sheet
 */
export function formatSheetDate(dateStr?: string | null): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (isNaN(monthIdx) || isNaN(day) || monthIdx < 0 || monthIdx > 11) return dateStr;
  return `${day} ${MONTHS_SHORT[monthIdx]} ${year}`;
}

/**
 * Formats task minutes into sheet style ("15 Mins", "1 Hour", "1.5 Hours", "4.5 Hours", or "0")
 */
export function formatSheetTime(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "0";
  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? "Min" : "Mins"}`;
  }
  const hours = minutes / 60;
  if (Number.isInteger(hours)) {
    return `${hours} ${hours === 1 ? "Hour" : "Hours"}`;
  }
  if (minutes % 30 === 0) {
    return `${hours} Hours`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

/**
 * Formats daily total minutes into "8 hour 45 min" or "0"
 */
export function formatSheetTotalTime(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "0";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h} hour ${m} min`;
  if (h > 0) return `${h} ${h === 1 ? "hour" : "hours"}`;
  return `${m} min`;
}
