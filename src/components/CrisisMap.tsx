"use client";

import React, { useEffect, useRef } from "react";
import type * as LeafletNS from "leaflet";
import { HazardZone, Incident, SupplyHub, Volunteer } from "@/types/crisis";

interface CrisisMapProps {
  center: [number, number];
  zoom: number;
  incidents: Incident[];
  volunteers: Volunteer[];
  hubs: SupplyHub[];
  hazardZones: HazardZone[];
  selectedIncidentId: string | null;
  onSelectIncident: (id: string) => void;
}

export default function CrisisMap({
  center,
  zoom,
  incidents,
  volunteers,
  hubs,
  hazardZones,
  selectedIncidentId,
  onSelectIncident,
}: CrisisMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const layerGroupRef = useRef<LeafletNS.LayerGroup | null>(null);
  const lastCenterRef = useRef<string>("");

  // Initialize map once
  useEffect(() => {
    let active = true;
    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center,
        zoom,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
      lastCenterRef.current = `${center[0]},${center[1]}`;
    }

    initMap();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recenter when scenario changes
  useEffect(() => {
    const key = `${center[0]},${center[1]}`;
    if (mapRef.current && lastCenterRef.current !== key) {
      mapRef.current.setView(center, zoom, { animate: true });
      lastCenterRef.current = key;
    }
  }, [center, zoom]);

  // Redraw markers, hazard zones & dispatch route lines
  useEffect(() => {
    let cancelled = false;

    async function renderLayers() {
      if (!mapRef.current || !layerGroupRef.current) return;
      const L = await import("leaflet");
      if (cancelled || !layerGroupRef.current) return;

      const group = layerGroupRef.current;
      group.clearLayers();

      // 1. Hazard Zones
      hazardZones.forEach((hz) => {
        const color = hz.severity === "critical" ? "#DC2626" : "#D97706";
        L.circle([hz.lat, hz.lng], {
          radius: hz.radiusMeters,
          color,
          weight: 1.5,
          dashArray: "5 5",
          fillColor: color,
          fillOpacity: 0.12,
        })
          .bindPopup(
            `<div style="font-size:12px;"><strong>${hz.name}</strong><br/><span style="color:#52606D;">${hz.description}</span></div>`
          )
          .addTo(group);
      });

      // 2. Supply Hubs
      hubs.forEach((hub) => {
        const icon = L.divIcon({
          className: "",
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<div style="width:28px;height:28px;border-radius:8px;background:#0F52BA;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;">H</div>`,
        });

        const topItems = hub.items
          .slice(0, 3)
          .map((i) => `${i.quantity} ${i.name}`)
          .join("<br/>");

        L.marker([hub.lat, hub.lng], { icon })
          .bindPopup(
            `<div style="font-size:12px;"><strong>${hub.name}</strong><br/><span style="color:#52606D;">${hub.address}</span><hr style="margin:6px 0;border-color:#E2E5E1;"/>${topItems}</div>`
          )
          .addTo(group);
      });

      // 3. Volunteers
      volunteers.forEach((vol) => {
        const bg = vol.status === "available" ? "#059669" : "#475569";
        const icon = L.divIcon({
          className: "",
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;">V</div>`,
        });

        L.marker([vol.lat, vol.lng], { icon })
          .bindPopup(
            `<div style="font-size:12px;"><strong>${vol.name}</strong> (${
              vol.status === "available" ? "Ready" : "Dispatched"
            })<br/><span style="color:#52606D;">${vol.vehicle}</span></div>`
          )
          .addTo(group);
      });

      // 4. Incidents
      incidents.forEach((inc) => {
        const isSelected = inc.id === selectedIncidentId;
        const color =
          inc.status === "resolved"
            ? "#059669"
            : inc.severity === "critical"
            ? "#DC2626"
            : inc.severity === "high"
            ? "#D97706"
            : "#0F52BA";

        const size = isSelected ? 34 : 28;
        const ring = isSelected ? "box-shadow:0 0 0 4px rgba(15,82,186,0.28),0 3px 10px rgba(0,0,0,0.3);" : "box-shadow:0 2px 8px rgba(0,0,0,0.28);";

        const icon = L.divIcon({
          className: "",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#fff;border:2.5px solid #fff;${ring}display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;cursor:pointer;">!</div>`,
        });

        const marker = L.marker([inc.lat, inc.lng], { icon }).addTo(group);
        marker.on("click", () => onSelectIncident(inc.id));
        marker.bindTooltip(`${inc.title} (${inc.severity.toUpperCase()})`, {
          direction: "top",
          offset: [0, -14],
        });
      });

      // 5. Route lines for selected incident (Volunteer -> Hub -> Incident)
      const selected = incidents.find((i) => i.id === selectedIncidentId);
      if (selected && selected.status !== "resolved") {
        const vol = volunteers.find((v) => v.id === selected.assignedVolunteerId);
        const hub = hubs.find((h) => h.id === selected.assignedHubId);

        const path: [number, number][] = [];
        if (vol) path.push([vol.lat, vol.lng]);
        if (hub) path.push([hub.lat, hub.lng]);
        path.push([selected.lat, selected.lng]);

        if (path.length >= 2) {
          L.polyline(path, {
            color: "#0F52BA",
            weight: 3,
            dashArray: "7 6",
            opacity: 0.9,
          }).addTo(group);
        }
      }
    }

    renderLayers();
    return () => {
      cancelled = true;
    };
  }, [incidents, volunteers, hubs, hazardZones, selectedIncidentId, onSelectIncident]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-civic-border bg-white shadow-sm">
      {/* Map Header Overlay */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-civic-border bg-white px-4 py-2.5">
        <div>
          <h2 className="text-sm font-semibold text-civic-ink">
            Live Neighborhood Dispatch Map
          </h2>
          <p className="text-xs text-civic-muted">
            Click any incident pin (!) to inspect route & matched responder
          </p>
        </div>

        {/* Clean Map Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-civic-muted">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" />
            Critical
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-600" />
            High
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Volunteer / Resolved
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-civic-cobalt" />
            Supply Hub
          </span>
        </div>
      </div>

      <div ref={containerRef} className="h-[340px] w-full sm:h-[380px]" />
    </div>
  );
}
