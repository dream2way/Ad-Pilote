"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Shield } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";

export default function UserProfilePage() {
  const { selectedAgency, showToast } = useAdPilot();
  const { user, updateUserDisplayName } = useAuth();

  const [fullNameDraft, setFullNameDraft] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);

  const fullName = fullNameDraft ?? user?.displayName ?? "";
  const email = emailDraft ?? user?.email ?? "";

  const initials = useMemo(() => {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "WO";
    return parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("");
  }, [fullName]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      await updateUserDisplayName(fullName);
    }
    showToast("Profile updated", `${fullName.trim() || "Workspace Owner"} · ${email.trim()}`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            User Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage your personal account details, email, and password.
          </p>
        </div>

        <Link
          href="/security"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Shield className="h-3.5 w-3.5" />
          <span>Security Settings</span>
        </Link>
      </div>

      <form
        onSubmit={handleSave}
        className="max-w-xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1456db] text-sm font-bold text-white">
            {initials}
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {fullName.trim() || "Workspace Owner"}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Organization Owner · {selectedAgency}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullNameDraft(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Email Address
            </label>
            <input
              required
              type="email"
              value={email}
              readOnly={Boolean(user)}
              onChange={(e) => setEmailDraft(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 read-only:bg-slate-50 read-only:text-slate-500 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:read-only:bg-slate-900 dark:read-only:text-slate-400"
            />
            {user ? (
              <p className="mt-1 text-[11px] text-slate-400">
                Sign-in email is managed via your authentication provider.
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
