"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Truck,
  UserCheck,
} from "lucide-react";
import {
  Incident,
  RoleView,
  Severity,
  SupplyHub,
  Volunteer,
} from "@/types/crisis";

interface PriorityBoardProps {
  incidents: Incident[];
  volunteers: Volunteer[];
  hubs: SupplyHub[];
  roleView: RoleView;
  selectedIncidentId: string | null;
  onSelectIncident: (id: string) => void;
  onClaimIncident: (incidentId: string, volunteerId?: string) => void;
  onResolveIncident: (incidentId: string) => void;
}

const SEVERITY_STYLES: Record<Severity, string> = {
  critical: "border-red-200 bg-red-50 text-red-800",
  high: "border-amber-200 bg-amber-50 text-amber-800",
  medium: "border-blue-200 bg-blue-50 text-blue-800",
};

const STATUS_LABEL: Record<Incident["status"], string> = {
  open: "Needs Volunteer",
  dispatched: "Dispatched",
  en_route: "En Route",
  resolved: "Resolved",
};

export default function PriorityBoard({
  incidents,
  volunteers,
  hubs,
  roleView,
  selectedIncidentId,
  onSelectIncident,
  onClaimIncident,
  onResolveIncident,
}: PriorityBoardProps) {
  const [filter, setFilter] = useState<"all" | "critical" | "open" | "resolved">(
    "all"
  );

  const availableVolunteers = volunteers.filter((v) => v.status === "available");
  const openCount = incidents.filter((i) => i.status !== "resolved").length;
  const criticalCount = incidents.filter(
    (i) => i.severity === "critical" && i.status !== "resolved"
  ).length;

  const filtered = incidents.filter((inc) => {
    if (filter === "critical") return inc.severity === "critical" && inc.status !== "resolved";
    if (filter === "open") return inc.status === "open";
    if (filter === "resolved") return inc.status === "resolved";
    return true;
  });

  // Sort unresolved critical first
  const sorted = [...filtered].sort((a, b) => {
    if (a.status === "resolved" && b.status !== "resolved") return 1;
    if (a.status !== "resolved" && b.status === "resolved") return -1;
    const rank = { critical: 0, high: 1, medium: 2 };
    return rank[a.severity] - rank[b.severity];
  });

  return (
    <section className="rounded-xl border border-civic-border bg-white p-4 shadow-sm">
      {/* Header + Stats */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-civic-ink">
            3. Live Priority Dispatch Board
          </h2>
          <p className="text-xs text-civic-muted">
            {openCount} active · {criticalCount} critical ·{" "}
            {availableVolunteers.length} volunteers ready
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-civic-border bg-civic-canvas p-0.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "critical", label: "Critical" },
              { id: "open", label: "Unassigned" },
              { id: "resolved", label: "Resolved" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                filter === f.id
                  ? "bg-white text-civic-ink shadow-sm"
                  : "text-civic-muted hover:text-civic-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Incident List */}
      <div className="space-y-3">
        {sorted.length === 0 && (
          <div className="rounded-lg border border-dashed border-civic-border bg-civic-canvas/50 p-6 text-center text-xs text-civic-muted">
            No incidents match this filter right now.
          </div>
        )}

        {sorted.map((inc) => {
          const isSelected = inc.id === selectedIncidentId;
          const assignedVol = volunteers.find(
            (v) => v.id === inc.assignedVolunteerId
          );
          const assignedHub = hubs.find((h) => h.id === inc.assignedHubId);
          const isResolved = inc.status === "resolved";

          return (
            <article
              key={inc.id}
              onClick={() => onSelectIncident(inc.id)}
              className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                isSelected
                  ? "border-civic-cobalt bg-blue-50/25 ring-2 ring-civic-cobalt/15"
                  : "border-civic-border bg-white hover:border-slate-300"
              } ${isResolved ? "opacity-75" : ""}`}
            >
              {/* Top Row */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        isResolved
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : SEVERITY_STYLES[inc.severity]
                      }`}
                    >
                      {isResolved ? "Resolved" : inc.severity}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-civic-muted">
                      {STATUS_LABEL[inc.status]}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-civic-muted">
                      <Clock className="h-3 w-3" />
                      {inc.createdAt}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-civic-ink">
                    {inc.title}
                  </h3>
                </div>

                <span className="flex items-center gap-1 rounded-md bg-civic-canvas px-2 py-1 text-xs font-medium text-civic-ink">
                  <MapPin className="h-3.5 w-3.5 text-civic-cobalt" />
                  {inc.address}
                </span>
              </div>

              {/* Summary */}
              <p className="mt-2 text-xs leading-relaxed text-civic-muted">
                {inc.summary}
              </p>

              {/* Hazard Warning */}
              {inc.hazardWarning && !isResolved && (
                <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{inc.hazardWarning}</span>
                </div>
              )}

              {/* Assignment & Supplies */}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {assignedVol ? (
                  <span className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-900">
                    <Truck className="h-3.5 w-3.5 text-emerald-700" />
                    <span>
                      {assignedVol.name} · {assignedVol.vehicle}
                    </span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-medium text-red-800">
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Awaiting volunteer claim</span>
                  </span>
                )}

                {inc.itemsAllocated.length > 0 && (
                  <span className="flex items-center gap-1.5 rounded-lg border border-civic-border bg-civic-canvas px-2.5 py-1 text-civic-ink">
                    <Package className="h-3.5 w-3.5 text-civic-cobalt" />
                    <span>
                      {assignedHub ? `${assignedHub.name}: ` : ""}
                      {inc.itemsAllocated
                        .map((i) => `${i.quantity}x ${i.name}`)
                        .join(", ")}
                    </span>
                  </span>
                )}
              </div>

              {/* Expanded Action Steps & Role Actions when selected */}
              {isSelected && (
                <div
                  className="mt-3 border-t border-civic-border pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-civic-muted">
                    Field Action Plan
                  </div>
                  <ul className="mb-3 space-y-1">
                    {inc.actionSteps.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-civic-ink"
                      >
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-civic-cobalt">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Interactive Role Controls */}
                  {!isResolved && roleView !== "citizen" && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!assignedVol && availableVolunteers.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onClaimIncident(inc.id, availableVolunteers[0].id)
                          }
                          className="flex items-center gap-1.5 rounded-lg bg-civic-cobalt px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>
                            {roleView === "volunteer"
                              ? `Claim as ${availableVolunteers[0].name}`
                              : `Assign ${availableVolunteers[0].name}`}
                          </span>
                        </button>
                      )}

                      {roleView === "coordinator" && availableVolunteers.length > 0 && (
                        <select
                          aria-label="Assign specific volunteer"
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              onClaimIncident(inc.id, e.target.value);
                            }
                          }}
                          className="rounded-lg border border-civic-border bg-white px-2.5 py-1.5 text-xs text-civic-ink focus:border-civic-cobalt focus:outline-none"
                        >
                          <option value="">Reassign volunteer...</option>
                          {availableVolunteers.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.name} ({v.vehicle})
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => onResolveIncident(inc.id)}
                        className="flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Resolved</span>
                      </button>
                    </div>
                  )}

                  {roleView === "citizen" && !isResolved && (
                    <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">
                      {assignedVol
                        ? `Live Status: ${assignedVol.name} (${assignedVol.vehicle}) has been dispatched to ${inc.address}.`
                        : "Live Status: Your report is prioritized on the neighborhood board and waiting for the next available volunteer."}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
