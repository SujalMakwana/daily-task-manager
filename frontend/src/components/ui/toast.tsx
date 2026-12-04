"use client";

import React, { createContext, useContext, useCallback } from "react";
import { ToastContainer, toast as toastify } from "react-toastify";
import { useTheme } from "@/components/theme-provider";

type ToastType = "success" | "error" | "info";

interface ToastContextValue {
  toast: (options: { title: string; message?: string; type?: ToastType }) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

function formatToastContent(title: string, message?: string) {
  return (
    <div className="text-xs leading-snug">
      <div className="font-semibold">{title}</div>
      {message && <div className="opacity-85 mt-0.5">{message}</div>}
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { isDark } = useTheme();

  const triggerToast = useCallback(
    (options: { title: string; message?: string; type?: ToastType }) => {
      const content = formatToastContent(options.title, options.message);
      switch (options.type) {
        case "success":
          toastify.success(content);
          break;
        case "error":
          toastify.error(content);
          break;
        default:
          toastify.info(content);
          break;
      }
    },
    []
  );

  const value: ToastContextValue = {
    toast: triggerToast,
    success: (title: string, message?: string) =>
      triggerToast({ title, message, type: "success" }),
    error: (title: string, message?: string) =>
      triggerToast({ title, message, type: "error" }),
    info: (title: string, message?: string) =>
      triggerToast({ title, message, type: "info" }),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer
        position="bottom-right"
        autoClose={3500}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme={isDark ? "dark" : "light"}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
