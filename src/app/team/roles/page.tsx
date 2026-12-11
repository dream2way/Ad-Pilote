"use client";

import React, { useState } from "react";
import { Save } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { PaginationBar } from "@/components/ui/PaginationBar";
import type { PermissionMatrixRow, PermissionValue } from "@/lib/types";

type RoleColumnKey = "superAdmin" | "orgOwner" | "agencyManager" | "analyst" | "clientUser";

const ROLE_COLUMNS: Array<{ key: RoleColumnKey; label: string }> = [
  { key: "superAdmin", label: "Super Admin" },
  { key: "orgOwner", label: "Org Owner" },
  { key: "agencyManager", label: "Agency Manager" },
  { key: "analyst", label: "Analyst" },
  { key: "clientUser", label: "Client User" },
];

function cyclePermission(current: PermissionValue, isClientUser: boolean): PermissionValue {
  if (isClientUser) {
    if (current === "✓ (Own)") return "✓";
    if (current === "✓") return "—";
    return "✓ (Own)";
  }
  return current === "✓" ? "—" : "✓";
}

export default function RolePermissionMatrixPage() {
  const { permissionMatrix, savePermissionMatrix } = useAdPilot();
  const [rowsDraft, setRowsDraft] = useState<PermissionMatrixRow[] | null>(null);
  const rows = rowsDraft ?? permissionMatrix;

  const handleToggle = (rowId: string, colKey: RoleColumnKey) => {
    if (colKey === "superAdmin") return;
    setRowsDraft((prev) =>
      (prev ?? permissionMatrix).map((row) =>
        row.id === rowId
          ? { ...row, [colKey]: cyclePermission(row[colKey], colKey === "clientUser") }
          : row
      )
    );
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Role &amp; Permission Matrix
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Control granular access across Super Admin, Organization Owner, Agency Manager,
            Analyst, and Client User.
          </p>
        </div>

        <button
          type="button"
          onClick={() => savePermissionMatrix(rows)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Matrix</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Permissions Matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Toggle capability flags per role.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Permission</th>
                {ROLE_COLUMNS.map((col) => (
                  <th key={col.key} className="px-3 py-3">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {row.permission}
                  </td>
                  {ROLE_COLUMNS.map((col) => {
                    const value = row[col.key];
                    const locked = col.key === "superAdmin";
                    return (
                      <td key={col.key} className="px-3 py-3.5">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => handleToggle(row.id, col.key)}
                          title={locked ? "Super Admin retains full access" : "Click to toggle permission"}
                          className={
                            locked
                              ? "cursor-default font-medium text-slate-700 dark:text-slate-300"
                              : "cursor-pointer rounded px-1.5 py-0.5 font-medium text-slate-700 transition hover:bg-blue-50 hover:text-[#1456db] dark:text-slate-300 dark:hover:bg-blue-950/60"
                          }
                        >
                          {value}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar total={rows.length} />
      </div>
    </div>
  );
}
