import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Round a currency or cost metric to 2 decimal places */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Compute Cost Per Lead / Result rounded to 2 decimal places */
export function calculateCpl(spend: number, results: number): number {
  if (!Number.isFinite(spend) || !Number.isFinite(results) || results <= 0) return 0;
  return roundCurrency(spend / results);
}

/** Format numbers using Indian numbering system (e.g., 4,85,200) */
export function formatINR(amount: number, decimals = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
  return `₹${formatted}`;
}

/** Format currency with exact 2-decimal precision for non-zero amounts (e.g., ₹9.75, ₹4,600.50) */
export function formatExactINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return formatINR(safe, safe === 0 ? 0 : 2);
}

export function formatAccountFundSummary(account: {
  adsFund?: number;
  balance?: number;
  isPrepayAccount?: boolean;
  fundingSourceDisplay?: string;
  accountStatusCode?: number;
  permissionStatus?: string;
}): {
  primary: string;
  secondary?: string;
  tone: "emerald" | "amber" | "rose" | "slate";
} {
  if (typeof account.adsFund === "number") {
    return {
      primary: formatExactINR(account.adsFund),
      secondary: account.fundingSourceDisplay || "Prepaid Funds",
      tone:
        account.accountStatusCode === 3
          ? "rose"
          : account.adsFund > 0
            ? "emerald"
            : "amber",
    };
  }
  if (typeof account.balance === "number") {
    const hasPaymentIssue = account.accountStatusCode === 3;
    return {
      primary: formatExactINR(account.balance),
      secondary: hasPaymentIssue
        ? "Payment Error / Balance Due"
        : account.fundingSourceDisplay ||
          (account.isPrepayAccount ? "Prepaid Balance" : "Current Balance"),
      tone: hasPaymentIssue || account.balance > 0 ? "rose" : "slate",
    };
  }
  if (account.fundingSourceDisplay) {
    return {
      primary: account.fundingSourceDisplay,
      secondary: account.isPrepayAccount ? "Prepaid" : "Postpaid",
      tone: "slate",
    };
  }
  return {
    primary: "—",
    secondary: account.permissionStatus === "Healthy" ? "Click Sync Now" : undefined,
    tone: "slate",
  };
}

export function formatIndianNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Trigger a real client-side CSV file download */
export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
