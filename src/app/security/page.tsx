"use client";

import React, { useState } from "react";
import Link from "next/link";
import { sendEmailVerification, sendPasswordResetEmail } from "firebase/auth";
import { History, KeyRound, MailCheck } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { useAuth } from "@/context/AuthContext";
import { getFirebaseServices } from "@/lib/firebase/config";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function SecuritySettingsPage() {
  const { showToast } = useAdPilot();
  const { user, authRequired, signOutUser } = useAuth();
  const [sendingReset, setSendingReset] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  const handleSendPasswordReset = async () => {
    const auth = getFirebaseServices()?.auth;
    if (!auth || !user?.email) return;
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      showToast("Password reset sent", `Sent reset instructions to ${user.email}.`);
    } catch (err) {
      showToast(
        "Password reset failed",
        err instanceof Error ? err.message : "Could not send password reset email.",
        "warning"
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleSendEmailVerification = async () => {
    if (!user) return;
    setSendingVerify(true);
    try {
      await sendEmailVerification(user);
      showToast("Verification email sent", `Check ${user.email ?? "your inbox"}.`);
    } catch (err) {
      showToast(
        "Verification failed",
        err instanceof Error ? err.message : "Could not send verification email.",
        "warning"
      );
    } finally {
      setSendingVerify(false);
    }
  };

  const handleSignOutSession = async () => {
    if (user) {
      await signOutUser();
      showToast("Signed out", "Your current browser session has been signed out.");
      return;
    }
    showToast(
      "Local workspace session",
      "No active cloud session to revoke in demo mode."
    );
  };

  const providerLabel = user?.providerData?.[0]?.providerId ?? "email/password";

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Security Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review authentication status, sign-in provider, and session activity logs.
          </p>
        </div>

        <Link
          href="/security/logs"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <History className="h-3.5 w-3.5" />
          <span>Activity Logs</span>
        </Link>
      </div>

      <div className="max-w-2xl rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Authentication Protection
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {user
                ? `Signed in as ${user.email ?? user.uid} (${providerLabel})`
                : authRequired
                  ? "Firebase Authentication enforced for workspace access"
                  : "Local browser session mode (configure Firebase Auth for MFA/cloud SSO)"}
            </div>
          </div>
          <StatusBadge
            label={user ? "Authenticated" : authRequired ? "Enforced" : "Local Mode"}
            variant={user ? "green" : "slate"}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Current Browser Session
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {user ? "Active cloud session on this browser" : "Active local browser session"}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOutSession}
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Sign Out This Session
          </button>
        </div>

        {user?.email ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Account Verification &amp; Credentials
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Email {user.emailVerified ? "verified" : "not verified yet"} ({user.email})
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!user.emailVerified ? (
                <button
                  type="button"
                  disabled={sendingVerify}
                  onClick={() => void handleSendEmailVerification()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <MailCheck className="h-3.5 w-3.5" />
                  <span>{sendingVerify ? "Sending..." : "Verify Email"}</span>
                </button>
              ) : null}
              {providerLabel === "password" ? (
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handleSendPasswordReset()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{sendingReset ? "Sending..." : "Send Password Reset"}</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
