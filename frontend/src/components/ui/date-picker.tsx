"use client";

import React from "react";
import DatePicker from "react-datepicker";
import { Calendar, Clock, ChevronLeft, ChevronRight } from "lucide-react";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: 21 }, (_, i) => currentYear - 10 + i);

function parseYYYYMMDD(value?: string | null): Date | null {
  if (!value) return null;
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
}

function formatYYYYMMDD(date: Date | null): string {
  if (!date || isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseHHMM(value?: string | null): Date | null {
  if (!value) return null;
  const parts = value.split(":").map(Number);
  if (parts.length < 2 || parts.some(isNaN)) return null;
  const d = new Date();
  d.setHours(parts[0], parts[1], 0, 0);
  return d;
}

function formatHHMM(date: Date | null): string {
  if (!date || isNaN(date.getTime())) return "";
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

interface ThemedDatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  isClearable?: boolean;
  className?: string;
  compact?: boolean;
}

export function ThemedDatePicker({
  value,
  onChange,
  placeholder = "Select date",
  required = false,
  isClearable = false,
  className = "",
  compact = false,
}: ThemedDatePickerProps) {
  const selectedDate = parseYYYYMMDD(value);

  return (
    <div className={`relative inline-flex items-center w-full ${className}`}>
      <Calendar
        className={`pointer-events-none absolute left-2.5 text-slate-400 z-10 ${
          compact ? "w-3.5 h-3.5" : "w-4 h-4"
        }`}
      />
      <DatePicker
        selected={selectedDate}
        onChange={(date: Date | null) => onChange(formatYYYYMMDD(date))}
        dateFormat="d MMM yyyy"
        placeholderText={placeholder}
        required={required}
        isClearable={isClearable}
        showPopperArrow={false}
        popperPlacement="bottom-start"
        popperClassName="z-[100]"
        wrapperClassName="w-full"
        className={`w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer ${
          compact ? "pl-8 pr-6 py-1.5 text-xs" : "pl-9 pr-8 py-2 text-sm"
        }`}
        renderCustomHeader={({
          date,
          changeYear,
          changeMonth,
          decreaseMonth,
          increaseMonth,
          prevMonthButtonDisabled,
          nextMonthButtonDisabled,
        }) => (
          <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 rounded-t-lg">
            <button
              type="button"
              onClick={decreaseMonth}
              disabled={prevMonthButtonDisabled}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={MONTHS[date.getMonth()]}
                onChange={({ target: { value: m } }) =>
                  changeMonth(MONTHS.indexOf(m))
                }
                className="px-1.5 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={date.getFullYear()}
                onChange={({ target: { value: y } }) => changeYear(Number(y))}
                className="px-1.5 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={increaseMonth}
              disabled={nextMonthButtonDisabled}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 transition-colors"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      />
    </div>
  );
}

interface ThemedTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function ThemedTimePicker({
  value,
  onChange,
  placeholder = "HH:MM",
  className = "",
}: ThemedTimePickerProps) {
  const selectedTime = parseHHMM(value);

  return (
    <div className={`relative inline-flex items-center w-full ${className}`}>
      <Clock className="pointer-events-none absolute left-2.5 w-3.5 h-3.5 text-slate-400 z-10" />
      <DatePicker
        selected={selectedTime}
        onChange={(date: Date | null) => onChange(formatHHMM(date))}
        showTimeSelect
        showTimeSelectOnly
        timeIntervals={15}
        timeCaption="Time"
        dateFormat="HH:mm"
        timeFormat="HH:mm"
        placeholderText={placeholder}
        showPopperArrow={false}
        popperPlacement="bottom-start"
        popperClassName="z-[100]"
        wrapperClassName="w-full"
        className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
      />
    </div>
  );
}
