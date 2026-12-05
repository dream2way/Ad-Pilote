"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Plus, Send, Sparkles } from "lucide-react";
import { useAdPilot } from "@/context/AdPilotContext";
import { PrototypeBanner } from "@/components/ui/PrototypeBanner";
import { cn } from "@/lib/format";

const QUICK_PROMPTS = [
  "Analyse overall performance",
  "Find best-performing campaign",
  "Which campaigns have highest CPL?",
  "Identify wasted ad spend",
];

function formatRichText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function formatEstimateText(text: string) {
  if (text.startsWith("Estimate:")) {
    return (
      <>
        <strong className="font-semibold text-slate-900 dark:text-white">Estimate:</strong>
        {text.slice("Estimate:".length)}
      </>
    );
  }
  return text;
}

export default function AIAssistantPage() {
  const { aiThreads, addAiThread, sendAiMessage, applyAiThreadRecommendation } = useAdPilot();
  const [activeThreadId, setActiveThreadId] = useState(aiThreads[0]?.id ?? "thread-1");
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeThread = aiThreads.find((t) => t.id === activeThreadId) ?? aiThreads[0];
  const messageCount = activeThread?.messages.length ?? 0;

  useEffect(() => {
    if (messageCount > 1) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [messageCount]);

  const handleNewConversation = () => {
    const created = addAiThread("New Analysis Thread");
    setActiveThreadId(created.id);
  };

  const handleSend = (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || !activeThread) return;
    sendAiMessage(activeThread.id, query);
    if (!promptText) setInput("");
  };

  return (
    <div className="space-y-5">
      <PrototypeBanner message="AdPilot AI Prototype: Estimates and projections are based on historical sample data and are not guaranteed outcomes." />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AdPilot AI
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Your intelligent advertising analyst across all connected Meta ad accounts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNewConversation}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Conversation</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Recent Threads Sidebar */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 px-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Recent Threads
          </div>
          <ul className="space-y-1">
            {aiThreads.length === 0 ? (
              <li className="px-2 py-3 text-xs text-slate-400">No threads yet.</li>
            ) : null}
            {aiThreads.map((thread) => {
              const selected = thread.id === activeThread?.id;
              return (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(thread.id)}
                    className={cn(
                      "w-full truncate rounded-lg px-3 py-2.5 text-left text-xs font-medium transition",
                      selected
                        ? "bg-orange-50/90 font-semibold text-orange-700 dark:bg-amber-950/40 dark:text-amber-300"
                        : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                    )}
                  >
                    {thread.title}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Main Chat Area */}
        <div className="flex min-h-[520px] flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-9 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-4">
            {/* Quick Prompt Chips */}
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSend(chip)}
                  className="rounded-full border border-orange-200 bg-orange-50/50 px-3 py-1.5 text-xs font-medium text-orange-700 transition hover:bg-orange-100/70 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Thread Messages */}
            <div className="space-y-3">
              {!activeThread ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                  No active conversation yet. Click <strong>New Conversation</strong> to start
                  chatting with AdPilot AI.
                </div>
              ) : null}
              {activeThread?.messages.map((msg) =>
                msg.sender === "user" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-xl rounded-xl bg-[#1456db] px-4 py-2.5 text-xs text-white">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        AdPilot AI
                      </span>
                      <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10.5px] font-semibold text-orange-700 dark:bg-amber-950/60 dark:text-amber-300">
                        {msg.timestamp.startsWith("Data:")
                          ? msg.timestamp
                          : `Data: ${msg.timestamp}`}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {formatRichText(msg.content)}
                    </p>

                    {msg.recommendation ? (
                      <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50/40 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/20">
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {formatEstimateText(msg.recommendation.estimateText)}
                        </div>
                        <button
                          type="button"
                          disabled={msg.recommendation.applied}
                          onClick={() =>
                            applyAiThreadRecommendation(activeThread.id, msg.id)
                          }
                          className={cn(
                            "mt-2.5 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                            msg.recommendation.applied
                              ? "bg-emerald-600 text-white"
                              : "bg-[#1456db] text-white hover:bg-[#1148b8]"
                          )}
                        >
                          {msg.recommendation.applied ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Applied</span>
                            </>
                          ) : (
                            <span>{msg.recommendation.actionLabel}</span>
                          )}
                        </button>
                      </div>
                    ) : null}
                  </div>
                )
              )}
              <div ref={endRef} />
            </div>
          </div>

          {/* Chat Input Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="mt-6 flex items-center gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AdPilot AI about campaigns, CPL, ROAS, or creatives..."
              className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1456db] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1456db] px-4 text-xs font-semibold text-white transition hover:bg-[#1148b8]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
