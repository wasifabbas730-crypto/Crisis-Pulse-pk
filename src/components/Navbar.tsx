"use client";

import React from "react";
import {
  Activity,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { HazardId, RoleView } from "@/types/crisis";

interface NavbarProps {
  scenarioId: HazardId;
  onScenarioChange: (id: HazardId) => void;
  roleView: RoleView;
  onRoleChange: (role: RoleView) => void;
  hasApiKey: boolean;
  forceDemoMode: boolean;
  onOpenSettings: () => void;
  onResetScenario: () => void;
}

const SCENARIO_OPTIONS: { id: HazardId; label: string }[] = [
  { id: "flood", label: "Karachi Flood" },
  { id: "blackout", label: "Lahore Blackout" },
  { id: "heatwave", label: "Islamabad Heatwave" },
];

const ROLE_OPTIONS: {
  id: RoleView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "coordinator", label: "Coordinator", icon: Activity },
  { id: "citizen", label: "Citizen", icon: ShieldAlert },
  { id: "volunteer", label: "Volunteer", icon: UserCheck },
];

export default function Navbar({
  scenarioId,
  onScenarioChange,
  roleView,
  onRoleChange,
  hasApiKey,
  forceDemoMode,
  onOpenSettings,
  onResetScenario,
}: NavbarProps) {
  const isLiveGemini = hasApiKey && !forceDemoMode;

  return (
    <header className="sticky top-0 z-30 border-b border-civic-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-civic-cobalt text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-civic-ink">
                CrisisPulse
              </span>
              <span className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-civic-muted sm:inline-block">
                Community Dispatch Agent
              </span>
            </div>
            <p className="text-xs text-civic-muted">
              Turn chaotic reports into coordinated neighborhood relief
            </p>
          </div>
        </div>

        {/* Scenario & Role Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Scenario Switcher */}
          <div
            className="flex items-center rounded-lg border border-civic-border bg-civic-canvas p-0.5"
            aria-label="Disaster scenario"
          >
            {SCENARIO_OPTIONS.map((opt) => {
              const active = scenarioId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onScenarioChange(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-white text-civic-ink shadow-sm"
                      : "text-civic-muted hover:text-civic-ink"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Role Switcher */}
          <div
            className="flex items-center rounded-lg border border-civic-border bg-civic-canvas p-0.5"
            aria-label="User perspective"
          >
            {ROLE_OPTIONS.map((role) => {
              const Icon = role.icon;
              const active = roleView === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => onRoleChange(role.id)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-civic-cobalt text-white shadow-sm"
                      : "text-civic-muted hover:text-civic-ink"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{role.label}</span>
                </button>
              );
            })}
          </div>

          {/* Gemini Connection Pill */}
          <button
            type="button"
            onClick={onOpenSettings}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isLiveGemini
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
            title="Configure Gemini API Key or Demo Mode"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isLiveGemini ? "Gemini Live" : "Demo Mode"}</span>
            <Settings className="h-3 w-3 opacity-70" />
          </button>

          {/* Reset Demo */}
          <button
            type="button"
            onClick={onResetScenario}
            className="flex items-center gap-1 rounded-lg border border-civic-border bg-white px-2.5 py-1.5 text-xs font-medium text-civic-muted transition-colors hover:bg-slate-50 hover:text-civic-ink"
            title="Reset scenario to initial state"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Subtle role helper strip */}
      <div className="border-t border-civic-border bg-civic-canvas/70 px-4 py-1.5 text-xs text-civic-muted sm:px-6">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-civic-cobalt" />
            {roleView === "coordinator" &&
              "Coordinator view: Feed incoming chaos on the left, inspect Gemini tool calls, and manage active dispatches."}
            {roleView === "citizen" &&
              "Citizen view: Report what you see by text, voice, or photo — track who is coming to help."}
            {roleView === "volunteer" &&
              "Volunteer view: Claim open neighborhood tasks, see needed hub supplies, and mark rescues complete."}
          </span>
        </div>
      </div>
    </header>
  );
}
