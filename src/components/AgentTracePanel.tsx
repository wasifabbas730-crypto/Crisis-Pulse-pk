"use client";

import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Wrench,
} from "lucide-react";
import { AgentTraceStep } from "@/types/crisis";

interface AgentTracePanelProps {
  trace: AgentTraceStep[];
  isRunning: boolean;
  lastMode?: "gemini" | "demo";
  modelUsed?: string;
  fallbackReason?: string;
}

export default function AgentTracePanel({
  trace,
  isRunning,
  lastMode,
  modelUsed,
  fallbackReason,
}: AgentTracePanelProps) {
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null);

  return (
    <section className="rounded-xl border border-civic-border bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-civic-cobalt">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-civic-ink">
              2. Live Gemini Agent Trace
            </h2>
            <p className="text-xs text-civic-muted">
              Watch how the agent verifies hazards, volunteers & supplies
            </p>
          </div>
        </div>

        {lastMode && (
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${
              lastMode === "gemini"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-civic-muted"
            }`}
          >
            {lastMode === "gemini" ? modelUsed || "gemini-4-hydrogen" : "Demo Simulator"}
          </span>
        )}
      </div>

      {fallbackReason && (
        <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {fallbackReason}
        </div>
      )}

      {isRunning && (
        <div className="space-y-2 rounded-lg border border-blue-100 bg-blue-50/60 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-civic-cobalt">
            <span className="inline-block h-2 w-2 animate-ping rounded-full bg-civic-cobalt" />
            <span>Running autonomous tool-calling loop...</span>
          </div>
          <p className="text-xs text-civic-muted">
            Checking hazard perimeter → matching nearest skilled volunteer → reserving hub inventory
          </p>
        </div>
      )}

      {!isRunning && trace.length === 0 && (
        <div className="rounded-lg border border-dashed border-civic-border bg-civic-canvas/50 p-4 text-center">
          <p className="text-xs font-medium text-civic-ink">
            Agent ready for incoming report
          </p>
          <p className="mt-1 text-xs text-civic-muted">
            Submit a message or click a 1-click scenario above to inspect every tool call Gemini makes.
          </p>
        </div>
      )}

      {!isRunning && trace.length > 0 && (
        <ol className="space-y-2">
          {trace.map((step) => {
            const isExpanded = expandedStepId === step.id;
            const hasPayload = Boolean(step.payload);

            return (
              <li
                key={step.id}
                className="rounded-lg border border-civic-border bg-civic-canvas/40 p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5">
                      {step.kind === "thinking" && (
                        <Cpu className="h-4 w-4 text-civic-cobalt" />
                      )}
                      {step.kind === "tool_call" && (
                        <Wrench className="h-4 w-4 text-amber-600" />
                      )}
                      {step.kind === "decision" && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-civic-ink">
                          {step.stepNumber}. {step.title}
                        </span>
                        {step.durationMs !== undefined && (
                          <span className="font-mono text-[10px] text-civic-muted">
                            {step.durationMs}ms
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-civic-muted">
                        {step.detail}
                      </p>
                    </div>
                  </div>

                  {hasPayload && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedStepId(isExpanded ? null : step.id)
                      }
                      className="shrink-0 rounded p-1 text-civic-muted hover:bg-white hover:text-civic-ink"
                      title="Inspect tool output JSON"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {isExpanded && step.payload && (
                  <pre className="mt-2 max-h-36 overflow-auto rounded-md border border-civic-border bg-white p-2 font-mono text-[11px] text-slate-700">
                    {JSON.stringify(step.payload, null, 2)}
                  </pre>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
