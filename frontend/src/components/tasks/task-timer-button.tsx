"use client";

import React, { useState } from "react";
import { Play, Square, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";

interface TaskTimerButtonProps {
  taskId: number;
  taskKey: string;
  isTimerRunning: boolean;
  size?: "sm" | "md";
  onTimerChange?: () => void;
  className?: string;
}

export function TaskTimerButton({
  taskId,
  taskKey,
  isTimerRunning,
  size = "sm",
  onTimerChange,
  className = "",
}: TaskTimerButtonProps) {
  const [loading, setLoading] = useState(false);
  const { success, error } = useToast();

  const handleToggleTimer = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (loading) return;

    setLoading(true);
    const action = isTimerRunning ? "stop" : "start";

    try {
      const res = await fetch(`/api/tasks/${taskId}/timer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update timer");
      }

      if (action === "start") {
        success("Timer Started", `Tracking time for ${taskKey}`);
      } else {
        const addedMin = data.timeLog?.minutes || 1;
        success("Timer Stopped", `Added ${addedMin}m to ${taskKey}`);
      }

      if (onTimerChange) {
        onTimerChange();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      error("Timer Error", msg);
    } finally {
      setLoading(false);
    }
  };

  const isSmall = size === "sm";

  if (isTimerRunning) {
    return (
      <button
        onClick={handleToggleTimer}
        disabled={loading}
        title="Stop timer"
        className={`inline-flex items-center gap-1.5 font-medium rounded-md transition-colors bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/80 dark:hover:bg-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-800 ${
          isSmall ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm"
        } ${className}`}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
        ) : (
          <>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-600"></span>
            </span>
            <Square className="w-3 h-3 fill-rose-600 text-rose-600" />
          </>
        )}
        <span>Stop</span>
      </button>
    );
  }

  return (
    <button
      onClick={handleToggleTimer}
      disabled={loading}
      title="Start timer"
      className={`inline-flex items-center gap-1 font-medium rounded-md transition-colors text-slate-600 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-300 dark:hover:text-blue-400 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 ${
        isSmall ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm"
      } ${className}`}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
      ) : (
        <Play className="w-3 h-3 fill-slate-500 hover:fill-blue-600 text-slate-500 hover:text-blue-600" />
      )}
      <span>Start</span>
    </button>
  );
}
