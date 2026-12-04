"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Package, Radio, Users } from "lucide-react";
import { INITIAL_SCENARIOS } from "@/data/scenarios";
import {
  AgentTraceStep,
  DispatchApiRequest,
  DispatchApiResponse,
  HazardId,
  RoleView,
  ScenarioData,
} from "@/types/crisis";
import Navbar from "@/components/Navbar";
import IntakePanel from "@/components/IntakePanel";
import AgentTracePanel from "@/components/AgentTracePanel";
import PriorityBoard from "@/components/PriorityBoard";
import SettingsModal from "@/components/SettingsModal";

const CrisisMap = dynamic(() => import("@/components/CrisisMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] items-center justify-center rounded-xl border border-civic-border bg-white text-xs text-civic-muted">
      Loading interactive neighborhood map...
    </div>
  ),
});

const STORAGE_KEY_SCENARIOS = "crisispulse_pk_scenarios_v2";
const STORAGE_KEY_SETTINGS = "crisispulse_settings_v1";

function cloneInitialScenarios(): Record<string, ScenarioData> {
  return JSON.parse(JSON.stringify(INITIAL_SCENARIOS)) as Record<
    string,
    ScenarioData
  >;
}

export default function HomePage() {
  const [scenarios, setScenarios] = useState<Record<string, ScenarioData>>(() =>
    cloneInitialScenarios()
  );
  const [scenarioId, setScenarioId] = useState<HazardId>("flood");
  const [roleView, setRoleView] = useState<RoleView>("coordinator");
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    INITIAL_SCENARIOS.flood.incidents[0]?.id ?? null
  );

  const [trace, setTrace] = useState<AgentTraceStep[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [lastMode, setLastMode] = useState<"gemini" | "demo" | undefined>();
  const [modelUsed, setModelUsed] = useState<string | undefined>();
  const [fallbackReason, setFallbackReason] = useState<string | undefined>();
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [apiKey, setApiKey] = useState("");
  const [useEnterpriseExpress, setUseEnterpriseExpress] = useState(false);
  const [forceDemoMode, setForceDemoMode] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate saved settings + backend DB state cleanly on client
  useEffect(() => {
    let active = true;
    async function hydrateState() {
      try {
        const savedSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);
        if (savedSettings) {
          const s = JSON.parse(savedSettings) as {
            apiKey?: string;
            useEnterpriseExpress?: boolean;
            forceDemoMode?: boolean;
          };
          if (s.apiKey) setApiKey(s.apiKey);
          if (typeof s.useEnterpriseExpress === "boolean") {
            setUseEnterpriseExpress(s.useEnterpriseExpress);
          }
          if (typeof s.forceDemoMode === "boolean") {
            setForceDemoMode(s.forceDemoMode);
          }
        }

        const res = await fetch("/api/state");
        if (res.ok && active) {
          const data = (await res.json()) as {
            scenarios?: Record<string, ScenarioData>;
          };
          if (
            data.scenarios?.flood &&
            data.scenarios?.blackout &&
            data.scenarios?.heatwave
          ) {
            setScenarios(data.scenarios);
          }
        } else {
          const savedScenarios = localStorage.getItem(STORAGE_KEY_SCENARIOS);
          if (savedScenarios && active) {
            const parsed = JSON.parse(savedScenarios) as Record<
              string,
              ScenarioData
            >;
            if (parsed.flood && parsed.blackout && parsed.heatwave) {
              setScenarios(parsed);
            }
          }
        }
      } catch {
        // Ignore network/storage errors
      } finally {
        if (active) setHydrated(true);
      }
    }

    hydrateState();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_SCENARIOS, JSON.stringify(scenarios));
    } catch {
      // Ignore storage quota errors
    }
  }, [scenarios, hydrated]);

  const currentScenario = scenarios[scenarioId];

  const handleScenarioChange = (id: HazardId) => {
    setScenarioId(id);
    setSelectedIncidentId(scenarios[id]?.incidents[0]?.id ?? null);
    setTrace([]);
    setFallbackReason(undefined);
    setErrorBanner(null);
  };

  const handleResetScenario = () => {
    const fresh = cloneInitialScenarios();
    setScenarios((prev) => ({
      ...prev,
      [scenarioId]: fresh[scenarioId],
    }));
    setSelectedIncidentId(fresh[scenarioId].incidents[0]?.id ?? null);
    setTrace([]);
    setLastMode(undefined);
    setModelUsed(undefined);
    setFallbackReason(undefined);
    setErrorBanner(null);

    fetch("/api/state", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset", scenarioId }),
    }).catch(() => {});
  };

  const handleSaveSettings = (next: {
    apiKey: string;
    useEnterpriseExpress: boolean;
    forceDemoMode: boolean;
  }) => {
    setApiKey(next.apiKey);
    setUseEnterpriseExpress(next.useEnterpriseExpress);
    setForceDemoMode(next.forceDemoMode);
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleSubmitReport = async (payload: {
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) => {
    setIsRunning(true);
    setErrorBanner(null);
    setFallbackReason(undefined);

    try {
      const reqBody: DispatchApiRequest = {
        reportText: payload.text,
        imageBase64: payload.imageBase64,
        imageMimeType: payload.imageMimeType,
        scenarioId,
        volunteers: currentScenario.volunteers,
        hubs: currentScenario.hubs,
        hazardZones: currentScenario.hazardZones,
        customApiKey: apiKey || undefined,
        useEnterpriseExpress,
        forceDemoMode,
      };

      const res = await fetch("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      });

      if (!res.ok) {
        const errData = (await res.json()) as { error?: string };
        throw new Error(errData.error || "Failed to dispatch report");
      }

      const data = (await res.json()) as DispatchApiResponse;

      setScenarios((prev) => {
        const sc = prev[scenarioId];
        return {
          ...prev,
          [scenarioId]: {
            ...sc,
            incidents: [data.incident, ...sc.incidents],
            volunteers: data.updatedVolunteers,
            hubs: data.updatedHubs,
          },
        };
      });

      setSelectedIncidentId(data.incident.id);
      setTrace(data.trace);
      setLastMode(data.mode);
      setModelUsed(data.modelUsed);
      setFallbackReason(data.fallbackReason);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not reach dispatch agent."
      );
    } finally {
      setIsRunning(false);
    }
  };

  const syncScenarioToBackend = useCallback(
    (id: HazardId, nextScenario: ScenarioData) => {
      fetch("/api/state", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          scenarioId: id,
          scenario: nextScenario,
        }),
      }).catch(() => {});
    },
    []
  );

  const handleClaimIncident = useCallback(
    (incidentId: string, volunteerId?: string) => {
      setScenarios((prev) => {
        const sc = prev[scenarioId];
        const targetVol = volunteerId
          ? sc.volunteers.find((v) => v.id === volunteerId)
          : sc.volunteers.find((v) => v.status === "available");

        if (!targetVol) return prev;

        const updatedScenario: ScenarioData = {
          ...sc,
          incidents: sc.incidents.map((inc) =>
            inc.id === incidentId
              ? {
                  ...inc,
                  status: "en_route",
                  assignedVolunteerId: targetVol.id,
                }
              : inc
          ),
          volunteers: sc.volunteers.map((v) =>
            v.id === targetVol.id
              ? { ...v, status: "assigned", assignedIncidentId: incidentId }
              : v
          ),
        };
        syncScenarioToBackend(scenarioId, updatedScenario);
        return {
          ...prev,
          [scenarioId]: updatedScenario,
        };
      });
    },
    [scenarioId, syncScenarioToBackend]
  );

  const handleResolveIncident = useCallback(
    (incidentId: string) => {
      setScenarios((prev) => {
        const sc = prev[scenarioId];
        const target = sc.incidents.find((i) => i.id === incidentId);
        const updatedScenario: ScenarioData = {
          ...sc,
          incidents: sc.incidents.map((inc) =>
            inc.id === incidentId ? { ...inc, status: "resolved" } : inc
          ),
          volunteers: sc.volunteers.map((v) =>
            v.id === target?.assignedVolunteerId
              ? { ...v, status: "available", assignedIncidentId: undefined }
              : v
          ),
        };
        syncScenarioToBackend(scenarioId, updatedScenario);
        return {
          ...prev,
          [scenarioId]: updatedScenario,
        };
      });
    },
    [scenarioId, syncScenarioToBackend]
  );

  return (
    <div className="min-h-screen bg-civic-canvas text-civic-ink">
      <Navbar
        scenarioId={scenarioId}
        onScenarioChange={handleScenarioChange}
        roleView={roleView}
        onRoleChange={setRoleView}
        hasApiKey={Boolean(apiKey)}
        forceDemoMode={forceDemoMode}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onResetScenario={handleResetScenario}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {/* Active Scenario Banner */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-civic-border bg-white px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-2.5 w-2.5 rounded-full bg-red-600" />
            <div>
              <span className="text-sm font-semibold text-civic-ink">
                {currentScenario.name}
              </span>
              <span className="ml-2 text-xs text-civic-muted">
                {currentScenario.subtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-civic-muted">
            <span className="flex items-center gap-1">
              <Radio className="h-3.5 w-3.5 text-civic-cobalt" />
              {currentScenario.hazardZones.length} active hazard zones
            </span>
          </div>
        </div>

        {errorBanner && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            {errorBanner}
          </div>
        )}

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Intake + Live Gemini Agent Trace + Live Resources */}
          <div className="space-y-5 lg:col-span-5">
            <IntakePanel
              samplePrompts={currentScenario.samplePrompts}
              isRunning={isRunning}
              onSubmitReport={handleSubmitReport}
            />

            <AgentTracePanel
              trace={trace}
              isRunning={isRunning}
              lastMode={lastMode}
              modelUsed={modelUsed}
              fallbackReason={fallbackReason}
            />

            {/* Live Volunteer & Hub Inventory Snapshot */}
            <section className="rounded-xl border border-civic-border bg-white p-4 shadow-sm">
              <h2 className="mb-3 text-sm font-semibold text-civic-ink">
                Live Neighborhood Resources
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-civic-border bg-civic-canvas/50 p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-civic-ink">
                    <Users className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Volunteers</span>
                  </div>
                  <ul className="space-y-1.5">
                    {currentScenario.volunteers.map((v) => (
                      <li
                        key={v.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate font-medium text-civic-ink">
                          {v.name}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            v.status === "available"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {v.status === "available" ? "Ready" : "Active"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-civic-border bg-civic-canvas/50 p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-civic-ink">
                    <Package className="h-3.5 w-3.5 text-civic-cobalt" />
                    <span>Supply Hubs</span>
                  </div>
                  <ul className="space-y-2">
                    {currentScenario.hubs.map((hub) => (
                      <li key={hub.id} className="text-xs">
                        <div className="font-medium text-civic-ink">
                          {hub.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-civic-muted">
                          {hub.items
                            .slice(0, 2)
                            .map((i) => `${i.quantity} ${i.name}`)
                            .join(" · ")}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Interactive Map + Live Priority Board */}
          <div className="space-y-5 lg:col-span-7">
            <CrisisMap
              center={currentScenario.center}
              zoom={currentScenario.zoom}
              incidents={currentScenario.incidents}
              volunteers={currentScenario.volunteers}
              hubs={currentScenario.hubs}
              hazardZones={currentScenario.hazardZones}
              selectedIncidentId={selectedIncidentId}
              onSelectIncident={setSelectedIncidentId}
            />

            <PriorityBoard
              incidents={currentScenario.incidents}
              volunteers={currentScenario.volunteers}
              hubs={currentScenario.hubs}
              roleView={roleView}
              selectedIncidentId={selectedIncidentId}
              onSelectIncident={setSelectedIncidentId}
              onClaimIncident={handleClaimIncident}
              onResolveIncident={handleResolveIncident}
            />
          </div>
        </div>
      </main>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        apiKey={apiKey}
        useEnterpriseExpress={useEnterpriseExpress}
        forceDemoMode={forceDemoMode}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
