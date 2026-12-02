"use client";

import { CheckCircle2, Info, AlertTriangle, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";

export function ToastContainer() {
  const { toasts, dismissToast } = useAdPilot();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {toast.variant === "warning" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          ) : toast.variant === "info" ? (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              {toast.title}
            </div>
            {toast.description ? (
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {toast.description}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
