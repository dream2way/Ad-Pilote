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
  recordLabel = "records",
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const showingCount = onPageChange
    ? Math.max(0, Math.min(total, safePage * pageSize) - (safePage - 1) * pageSize)
    : total;

  const pageNumbers: Array<number | "ellipsis"> = [];
  if (onPageChange && totalPages > 1) {
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pageNumbers.push(i);
    } else {
      const candidates = new Set<number>([
        1,
        2,
        safePage - 1,
        safePage,
        safePage + 1,
        totalPages - 1,
        totalPages,
      ]);
      const sorted = Array.from(candidates)
        .filter((n) => n >= 1 && n <= totalPages)
        .sort((a, b) => a - b);
      for (let i = 0; i < sorted.length; i += 1) {
        if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
          pageNumbers.push("ellipsis");
        }
        pageNumbers.push(sorted[i]);
      }
    }
  } else {
    pageNumbers.push(1);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
      <span>
        Showing {showingCount} of {total} {recordLabel}
      </span>
      {onPageChange && totalPages > 1 ? (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Prev
          </button>
          {pageNumbers.map((item, idx) =>
            item === "ellipsis" ? (
              <span key={`ellipsis-${idx}`} className="px-1 text-slate-400">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className={cn(
                  "h-7 min-w-7 rounded-lg px-2 text-xs font-semibold transition",
                  item === safePage
                    ? "bg-[#1456db] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                )}
              >
                {item}
              </button>
            )
          )}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
