"use client";

import React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, FileText, LayoutGrid, Pencil, Trash2, X } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { downloadCSV } from "@/lib/format";

export default function ClientProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const {
    clients,
    adAccounts,
    campaigns,
    updateClient,
    updateClientNotes,
    toggleClientHidden,
    deleteClient,
    showToast,
  } = useAdPilot();

  const client = clients.find((c) => c.id === id) ?? clients[0];
  const [editingNotes, setEditingNotes] = React.useState(false);
  const [notesDraft, setNotesDraft] = React.useState(client?.notes ?? "");
  const [editOpen, setEditOpen] = React.useState(false);
  const [nameDraft, setNameDraft] = React.useState("");
  const [legalNameDraft, setLegalNameDraft] = React.useState("");
  const [contactPersonDraft, setContactPersonDraft] = React.useState("");
  const [emailDraft, setEmailDraft] = React.useState("");
  const [phoneDraft, setPhoneDraft] = React.useState("");
  const [websiteDraft, setWebsiteDraft] = React.useState("");
  const [industryDraft, setIndustryDraft] = React.useState("");
  const [teamDraft, setTeamDraft] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const openEditModal = () => {
    if (!client) return;
    setNameDraft(client.name);
    setLegalNameDraft(client.legalName);
    setContactPersonDraft(client.contactPerson);
    setEmailDraft(client.email);
    setPhoneDraft(client.phone);
    setWebsiteDraft(client.website);
    setIndustryDraft(client.industry);
    setTeamDraft(client.assignedTeam);
    setEditOpen(true);
  };

  const handleSaveClientDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    updateClient(client.id, {
      name: nameDraft || client.name,
      legalName: legalNameDraft,
      contactPerson: contactPersonDraft,
      email: emailDraft,
      phone: phoneDraft,
      website: websiteDraft,
      industry: industryDraft,
      assignedTeam: teamDraft,
    });
    setEditOpen(false);
  };

  if (!client) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No client workspace found.{" "}
        <Link href="/clients" className="font-semibold text-[#1456db] hover:underline">
          Back to Clients
        </Link>
      </div>
    );
  }

  const assignedAccounts = adAccounts.filter((a) => a.clientId === client.id);

  const handleGenerateReport = () => {
    const clientCampaigns = campaigns.filter((c) => c.clientId === client.id);
    downloadCSV(
      `${client.id}-report.csv`,
      ["Client", "Campaign", "Objective", "Status", "Spend (INR)", "Results", "CPL", "ROAS"],
      clientCampaigns.map((c) => [
        client.name,
        c.name,
        c.objective,
        c.status,
        c.spent,
        c.results,
        c.cpl,
        `${c.roas}x`,
      ])
    );
    showToast("Client Report Generated", `Exported CSV report for ${client.name}.`);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {client.name} — Client Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {client.legalName} · {client.industry} · Active since {client.activeSince}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => toggleClientHidden(client.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {client.hidden ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Unhide Client</span>
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                <span>Hide Client</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
          <Link
            href={`/clients/workspace?id=${client.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Open Client Workspace</span>
          </Link>
          <button
            type="button"
            onClick={handleGenerateReport}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Generate Client Report</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Card */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Contact &amp; Account Details
            </h2>
            <button
              type="button"
              onClick={openEditModal}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1456db] hover:underline dark:text-blue-400"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit</span>
            </button>
          </div>
          <dl className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Contact Person:</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">
                {client.contactPerson}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Email:</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">{client.email}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Phone:</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">
                {client.phone || "Not set"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Website:</dt>
              <dd>
                {client.website ? (
                  <a
                    href={client.website}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#1456db] hover:underline dark:text-blue-400"
                  >
                    {client.website}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Assigned Team:</dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                {client.assignedTeam}
              </dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Workspace Notes
              </span>
              <button
                type="button"
                onClick={() => {
                  if (editingNotes) {
                    updateClientNotes(client.id, notesDraft);
                    setEditingNotes(false);
                  } else {
                    setNotesDraft(client.notes ?? "");
                    setEditingNotes(true);
                  }
                }}
                className="text-[11px] font-semibold text-[#1456db] hover:underline dark:text-blue-400"
              >
                {editingNotes ? "Save" : "Edit"}
              </button>
            </div>
            {editingNotes ? (
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            ) : (
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {client.notes || "No workspace notes added yet."}
              </p>
            )}
          </div>
        </div>

        {/* Right Card */}
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Assigned Meta Ad Accounts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Isolated ad accounts mapped to {client.name}.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Account Name</th>
                  <th className="px-3 py-3">Account ID</th>
                  <th className="px-3 py-3">Currency</th>
                  <th className="px-3 py-3">Timezone</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assignedAccounts.map((acc) => (
                  <tr
                    key={acc.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {acc.name}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {acc.id}
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                      {acc.currency}
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                      {acc.timezone}
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge
                        label={acc.permissionStatus === "Healthy" ? "Connected" : acc.permissionStatus}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/ad-accounts/detail?id=${acc.id}`}
                        className="font-semibold text-[#1456db] hover:underline dark:text-blue-400"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar total={assignedAccounts.length} />
        </div>
      </div>
      {editOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveClientDetails}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Edit Contact &amp; Account Details
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close edit client details"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Client / Brand Name *
                </label>
                <input
                  required
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Business / Legal Name
                </label>
                <input
                  value={legalNameDraft}
                  onChange={(e) => setLegalNameDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Contact Person
                </label>
                <input
                  value={contactPersonDraft}
                  onChange={(e) => setContactPersonDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Phone Number (For Call Ads)
                </label>
                <input
                  type="tel"
                  value={phoneDraft}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  placeholder="e.g., +91 95970 03029"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Website
                </label>
                <input
                  value={websiteDraft}
                  onChange={(e) => setWebsiteDraft(e.target.value)}
                  placeholder="https://example.in"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Industry
                </label>
                <input
                  value={industryDraft}
                  onChange={(e) => setIndustryDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Assigned Team
                </label>
                <input
                  value={teamDraft}
                  onChange={(e) => setTeamDraft(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1456db] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1148b8]"
              >
                Save Details
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Delete {client.name}?
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              This permanently removes {client.name} and its linked ad accounts, campaigns, and
              leads from your workspace.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteClient(client.id);
                  setConfirmDelete(false);
                  router.push("/clients");
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Delete Client
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
