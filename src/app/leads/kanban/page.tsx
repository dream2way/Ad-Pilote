"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Table2 } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { LeadsSubNav } from "@/components/LeadsSubNav";
import { formatINR } from "@/lib/format";
import type { LeadStage } from "@/lib/types";

const STAGES: LeadStage[] = [
  "New",
  "Contacted",
  "Interested",
  "Qualified",
  "Converted",
  "Lost",
];

export default function LeadKanbanBoardPage() {
  const { filteredLeads, moveLeadStage } = useAdPilot();

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Interactive Kanban: Click a lead card status button or drag cards to move across pipeline stages." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Lead Kanban Board
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Visual pipeline across New, Contacted, Interested, Qualified, Converted, and Lost
            stages.
          </p>
        </div>

        <Link
          href="/leads/table"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Table2 className="h-3.5 w-3.5" />
          <span>Table View</span>
        </Link>
      </div>

      <LeadsSubNav active="kanban" />

      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[1040px] grid-cols-6 gap-3.5">
          {STAGES.map((stage, stageIdx) => {
            const stageLeads = filteredLeads.filter((l) => l.status === stage);
            const nextStage = STAGES[stageIdx + 1];

            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain");
                  if (id) moveLeadStage(id, stage);
                }}
                className="flex min-h-[380px] flex-col rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{stage}</span>
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", lead.id)}
                      className="cursor-grab rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 transition hover:border-blue-300 active:cursor-grabbing dark:border-slate-700 dark:bg-slate-950/70"
                    >
                      <Link
                        href={`/leads/detail?id=${lead.id}`}
                        className="block text-xs font-semibold text-slate-900 hover:text-[#1456db] dark:text-white"
                      >
                        {lead.name}
                      </Link>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {lead.clientName}
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#1456db] dark:text-blue-400">
                          {lead.status === "Lost"
                            ? lead.lostReason || "Closed lost"
                            : lead.status === "Converted"
                              ? `${formatINR(lead.estimatedValue)} closed`
                              : `${formatINR(lead.estimatedValue)} est.`}
                        </span>

                        {nextStage ? (
                          <button
                            type="button"
                            onClick={() => moveLeadStage(lead.id, nextStage)}
                            title={`Move to ${nextStage}`}
                            className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-blue-300 hover:text-[#1456db] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          >
                            <span>{nextStage}</span>
                            <ChevronRight className="h-2.5 w-2.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                  {stageLeads.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-[11px] text-slate-400 dark:border-slate-800">
                      Drop lead here
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
