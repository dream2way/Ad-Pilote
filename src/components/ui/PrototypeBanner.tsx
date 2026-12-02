import { CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/format";

interface PrototypeBannerProps {
  message?: string;
  subMessage?: string;
  rightLabel?: string;
  variant?: "info" | "success";
  className?: string;
}

export function PrototypeBanner({
  message = "Demonstration Data: Sample agency metrics and prototype controls. Not live Meta Marketing API data.",
  subMessage,
  rightLabel = "Prototype Mode",
  variant = "info",
  className,
}: PrototypeBannerProps) {
  const isSuccess = variant === "success";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-[13px]",
        isSuccess
          ? "border-emerald-200 bg-emerald-50/90 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          : "border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af] dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200",
        className
      )}
    >
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-2 font-medium">
          {isSuccess ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#1d64f2] dark:text-blue-400" />
          )}
          <span>{message}</span>
        </div>
        {subMessage ? (
          <p className="pl-6 text-xs text-[#1e40af]/80 dark:text-blue-300/80">{subMessage}</p>
        ) : null}
      </div>
      {rightLabel ? (
        <span
          className={cn(
            "ml-auto text-xs font-semibold",
            isSuccess
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-[#1d64f2] dark:text-blue-300"
          )}
        >
          {rightLabel}
        </span>
      ) : null}
    </div>
  );
}
