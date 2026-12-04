"use client";

import React, { useState } from "react";
import { KeyRound, ShieldCheck, Sparkles, X } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  useEnterpriseExpress: boolean;
  forceDemoMode: boolean;
  onSave: (settings: {
    apiKey: string;
    useEnterpriseExpress: boolean;
    forceDemoMode: boolean;
  }) => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  apiKey,
  useEnterpriseExpress,
  forceDemoMode,
  onSave,
}: SettingsModalProps) {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftExpress, setDraftExpress] = useState(useEnterpriseExpress);
  const [draftDemo, setDraftDemo] = useState(forceDemoMode);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      apiKey: draftKey.trim(),
      useEnterpriseExpress: draftExpress,
      forceDemoMode: draftDemo,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-civic-border bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-civic-cobalt">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-civic-ink">
                Gemini API & Demo Settings
              </h2>
              <p className="text-xs text-civic-muted">
                Connect your hackathon key or run in safe Demo Simulator mode.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-civic-muted hover:bg-slate-100 hover:text-civic-ink"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-civic-ink">
              <KeyRound className="h-3.5 w-3.5 text-civic-cobalt" />
              <span>Gemini API Key (saved only in your browser)</span>
            </label>
            <input
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIza... (or leave blank for Demo Simulator)"
              className="w-full rounded-lg border border-civic-border bg-civic-canvas px-3 py-2 font-mono text-xs text-civic-ink focus:border-civic-cobalt focus:bg-white focus:outline-none focus:ring-2 focus:ring-civic-cobalt/15"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-civic-muted">
              Works with either a <strong>Google Cloud Express Mode API key</strong>{" "}
              (from project <code className="font-mono">gdp-event-6yjaek</code>) or a
              standard <strong>Google AI Studio</strong> key.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-civic-border bg-civic-canvas/50 p-3">
            <input
              type="checkbox"
              checked={draftExpress}
              onChange={(e) => setDraftExpress(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-civic-cobalt focus:ring-civic-cobalt"
            />
            <div className="text-xs">
              <div className="font-semibold text-civic-ink">
                Use Google Cloud Express Mode
              </div>
              <div className="text-civic-muted">
                Check this if your API key came from Google Cloud Console (
                <code className="font-mono">gdp-event-6yjaek</code>). Leave unchecked for
                Google AI Studio keys.
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-civic-border bg-civic-canvas/50 p-3">
            <input
              type="checkbox"
              checked={draftDemo}
              onChange={(e) => setDraftDemo(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-civic-cobalt focus:ring-civic-cobalt"
            />
            <div className="text-xs">
              <div className="font-semibold text-civic-ink">
                Force Demo Simulator Mode
              </div>
              <div className="text-civic-muted">
                Runs the full 4-tool dispatch simulation locally without spending API
                credits (also activates automatically if credits expire).
              </div>
            </div>
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="flex items-center gap-1 text-[11px] text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Automatic fallback always active
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-civic-border px-3 py-1.5 text-xs font-medium text-civic-muted hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-civic-cobalt px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
