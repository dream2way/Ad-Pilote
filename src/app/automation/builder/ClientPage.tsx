"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Play, Save } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn } from "@/lib/format";
import type { AutomationRule, WorkflowNode } from "@/lib/types";

const NODE_STYLES: Record<
  WorkflowNode["kind"],
  { border: string; bg: string; labelColor: string }
> = {
  TRIGGER: {
    border: "border-blue-300 dark:border-blue-800",
    bg: "bg-white dark:bg-slate-900",
    labelColor: "text-[#1456db] dark:text-blue-400",
  },
  CONDITION: {
    border: "border-slate-300 dark:border-slate-700",
    bg: "bg-slate-50/80 dark:bg-slate-800/70",
    labelColor: "text-slate-500 dark:text-slate-400",
  },
  "AI ANALYSIS": {
    border: "border-orange-300 dark:border-amber-800",
    bg: "bg-white dark:bg-slate-900",
    labelColor: "text-orange-600 dark:text-amber-400",
  },
  APPROVAL: {
    border: "border-amber-300 dark:border-amber-700",
    bg: "bg-amber-50/60 dark:bg-amber-950/30",
    labelColor: "text-amber-700 dark:text-amber-300",
  },
  ACTION: {
    border: "border-emerald-300 dark:border-emerald-800",
    bg: "bg-emerald-50/60 dark:bg-emerald-950/30",
    labelColor: "text-emerald-700 dark:text-emerald-400",
  },
};

function WorkflowBuilderEditor({
  rule,
  onSave,
  showToast,
}: {
  rule: AutomationRule;
  onSave: (nodes: WorkflowNode[]) => void;
  showToast: (title: string, description?: string) => void;
}) {
  const [nodes, setNodes] = useState<WorkflowNode[]>(rule.nodes);
  const [selectedStep, setSelectedStep] = useState<number>(1);
  const [activeTestStep, setActiveTestStep] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const selectedNode = nodes.find((n) => n.step === selectedStep) ?? nodes[0];

  const handleTest = () => {
    if (activeTestStep !== null) return;
    setActiveTestStep(1);
    let current = 1;
    timerRef.current = setInterval(() => {
      current += 1;
      if (current > nodes.length) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        setActiveTestStep(null);
        showToast(
          "Workflow test passed",
          `All ${nodes.length} automation nodes evaluated.`
        );
      } else {
        setActiveTestStep(current);
      }
    }, 450);
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner message="Visual Automation Builder: Trigger → Conditions → AI Analysis → Approval → Action" />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Workflow Builder — {rule.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Design, test, and toggle node-based Meta Ads automation pipelines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={activeTestStep !== null}
            onClick={handleTest}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{activeTestStep ? `Testing Step ${activeTestStep}...` : "Test Workflow"}</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(nodes)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save &amp; Enable Rule</span>
          </button>
        </div>
      </div>

      {/* Horizontal 5-Node Visual Canvas */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-[880px] items-center justify-between gap-2">
          {nodes.map((node, idx) => {
            const style = NODE_STYLES[node.kind];
            const isSelected = selectedStep === node.step;
            const isTesting = activeTestStep === node.step;

            return (
              <React.Fragment key={node.step}>
                <button
                  type="button"
                  onClick={() => setSelectedStep(node.step)}
                  className={cn(
                    "w-44 rounded-xl border-2 p-4 text-left transition",
                    style.border,
                    style.bg,
                    isSelected && "ring-2 ring-[#1456db]/30",
                    isTesting && "scale-[1.03] ring-4 ring-blue-400/50"
                  )}
                >
                  <div
                    className={cn(
                      "text-[10.5px] font-bold tracking-wider uppercase",
                      style.labelColor
                    )}
                  >
                    {node.step}. {node.kind}
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    {node.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {node.subtitle}
                  </div>
                </button>

                {idx < nodes.length - 1 ? (
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                ) : null}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Selected Node Inspector */}
      {selectedNode ? (
        <div className="max-w-3xl rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Node Configuration — {selectedNode.step}. {selectedNode.kind}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Node Label
              </label>
              <input
                value={selectedNode.title}
                onChange={(e) =>
                  setNodes((prev) =>
                    prev.map((n) =>
                      n.step === selectedNode.step ? { ...n, title: e.target.value } : n
                    )
                  )
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Evaluation Rule / Detail
              </label>
              <input
                value={selectedNode.subtitle}
                onChange={(e) =>
                  setNodes((prev) =>
                    prev.map((n) =>
                      n.step === selectedNode.step ? { ...n, subtitle: e.target.value } : n
                    )
                  )
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function WorkflowBuilderPage() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { automationRules, updateRuleNodes, showToast } = useAdPilot();

  const rule = automationRules.find((r) => r.id === id) ?? automationRules[0];

  if (!rule) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No automation rules created yet. Create a new automation workflow to open the visual
        builder.
      </div>
    );
  }

  return (
    <WorkflowBuilderEditor
      key={rule.id}
      rule={rule}
      onSave={(nodes) => updateRuleNodes(rule.id, nodes, true)}
      showToast={showToast}
    />
  );
}
