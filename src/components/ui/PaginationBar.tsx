import { cn } from "@/lib/format";

interface PaginationBarProps {
  total: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  recordLabel?: string;
}

export function PaginationBar({
  total,
  page = 1,
  pageSize = 10,
  onPageChange,
  recordLabel = "sample records",
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const showingCount = Math.min(total, page * pageSize) - (page - 1) * pageSize;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
      <span>
        Showing {Math.max(0, showingCount)} of {total} {recordLabel}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange?.(Math.max(1, page - 1))}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Prev
        </button>
        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => onPageChange?.(num)}
            className={cn(
              "h-7 min-w-7 rounded-lg px-2 text-xs font-semibold transition",
              num === page
                ? "bg-[#1456db] text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            )}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange?.(Math.min(totalPages, page + 1))}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Next
        </button>
      </div>
    </div>
  );
}
