import {
  AgentTraceStep,
  DispatchApiRequest,
  DispatchApiResponse,
  Incident,
  IncidentCategory,
  Severity,
} from "@/types/crisis";
import {
  SCENARIO_CENTERS,
  checkSupplyInventoryTool,
  findNearestVolunteersTool,
  resolveLocationTool,
} from "./agentTools";

export function runDemoDispatchAgent(
  req: DispatchApiRequest,
  fallbackReason?: string
): DispatchApiResponse {
  const text = req.reportText.toLowerCase();
  const trace: AgentTraceStep[] = [];
  const center = SCENARIO_CENTERS[req.scenarioId] ?? SCENARIO_CENTERS.flood;

  let category: IncidentCategory = "rescue";
  let severity: Severity = "high";
  const neededSupplies: string[] = [];

  if (
    text.includes("insulin") ||
    text.includes("diabetic") ||
    text.includes("oxygen") ||
    text.includes("dialysis") ||
    text.includes("faint") ||
    text.includes("nebulizer") ||
    text.includes("elderly") ||
    text.includes("medical") ||
    text.includes("ors")
  ) {
    category = "medical";
    severity = "critical";
    if (text.includes("insulin")) neededSupplies.push("Insulin Cold Packs");
    if (
      text.includes("battery") ||
      text.includes("nebulizer") ||
      text.includes("dialysis") ||
      text.includes("ups")
    ) {
      neededSupplies.push("Battery", "Power");
    }
    if (
      text.includes("heat") ||
      text.includes("dehydrat") ||
      text.includes("ac ") ||
      text.includes("ors")
    ) {
      neededSupplies.push("ORS", "Ice Cooling");
    }
  } else if (
    text.includes("wire") ||
    text.includes("spark") ||
    text.includes("power") ||
    text.includes("blackout")
  ) {
    category =
      text.includes("spark") || text.includes("wire") ? "hazard" : "power";
    severity = "critical";
    neededSupplies.push("Cones", "Battery");
  } else if (
    text.includes("sandbag") ||
    text.includes("overflow") ||
    text.includes("drain")
  ) {
    category = "hazard";
    severity = "high";
    neededSupplies.push("Sandbags");
  } else if (
    text.includes("water") ||
    text.includes("food") ||
    text.includes("thirst")
  ) {
    category = "water_food";
    neededSupplies.push("Water");
  } else if (
    text.includes("shelter") ||
    text.includes("ac ") ||
    text.includes("cooling")
  ) {
    category = "shelter";
    neededSupplies.push("Blankets", "Water");
  }

  if (
    text.includes("urgent") ||
    text.includes("trapped") ||
    text.includes("asap") ||
    text.includes("sparks")
  ) {
    severity = "critical";
  }
  if (neededSupplies.length === 0) neededSupplies.push("Water", "First Aid");

  trace.push({
    id: "step-1",
    stepNumber: 1,
    kind: "thinking",
    title:
      "Parsing citizen intake" + (req.imageBase64 ? " + photo attachment" : ""),
    detail: `Classified as ${severity.toUpperCase()} ${category.replace("_", " ")} report. Checking local landmark and hazard zones.`,
    durationMs: 140,
  });

  const locResult = resolveLocationTool(req.reportText, req.hazardZones, center);
  trace.push({
    id: "step-2",
    stepNumber: 2,
    kind: "tool_call",
    title: "Tool: check_hazard_zone",
    toolName: "check_hazard_zone",
    detail: `Resolved "${locResult.resolvedAddress}" (${locResult.lat}, ${locResult.lng})${
      locResult.inHazardZone
        ? ` · Inside ${locResult.hazardName}`
        : " · Outside active hazard perimeter"
    }`,
    payload: locResult,
    durationMs: 95,
  });

  const volResult = findNearestVolunteersTool(
    category,
    locResult.lat,
    locResult.lng,
    req.volunteers
  );
  const chosenVol = volResult.candidates[0];
  trace.push({
    id: "step-3",
    stepNumber: 3,
    kind: "tool_call",
    title: "Tool: find_nearest_volunteers",
    toolName: "find_nearest_volunteers",
    detail: chosenVol
      ? `Best match: ${chosenVol.name} (${chosenVol.vehicle}) — ${chosenVol.distanceKm} km away, ~${chosenVol.etaMinutes} min ETA`
      : "No idle volunteers right now — queueing as open priority dispatch",
    payload: volResult,
    durationMs: 110,
  });

  const hubResult = checkSupplyInventoryTool(
    neededSupplies,
    locResult.lat,
    locResult.lng,
    req.hubs
  );
  const chosenHub = hubResult.hubs[0];
  const allocated =
    chosenHub?.matchingItems.slice(0, 2).map((item) => ({
      name: item.name,
      quantity: Math.min(2, item.quantity),
    })) ?? [];

  trace.push({
    id: "step-4",
    stepNumber: 4,
    kind: "tool_call",
    title: "Tool: check_supply_inventory",
    toolName: "check_supply_inventory",
    detail: chosenHub
      ? `Matched ${chosenHub.hubName} (${chosenHub.distanceKm} km) · Reserving ${
          allocated.map((a) => `${a.quantity}x ${a.name}`).join(", ") ||
          "standard field kit"
        }`
      : "No nearby supply hub matched",
    payload: {
      hub: chosenHub?.hubName,
      allocated,
    },
    durationMs: 90,
  });

  const shortSnippet = req.reportText.trim().slice(0, 58).replace(/\s+\S*$/, "");
  const titleMap: Record<IncidentCategory, string> = {
    medical: "Urgent Medical & Supply Assist",
    rescue: "Stranded Resident Rescue Assist",
    power: "Critical Backup Power Dispatch",
    hazard: "Active Public Hazard Containment",
    water_food: "Emergency Hydration & Food Drop",
    shelter: "Emergency Cooling / Shelter Transfer",
  };

  const incidentId = `inc-${Date.now().toString().slice(-5)}`;
  const incident: Incident = {
    id: incidentId,
    title: `${titleMap[category]} — ${locResult.resolvedAddress.split(",")[0].trim()}`,
    summary:
      req.reportText.length > 125
        ? `${shortSnippet}...`
        : req.reportText.trim(),
    rawReport: req.reportText.trim(),
    severity,
    category,
    status: chosenVol ? "dispatched" : "open",
    address: locResult.resolvedAddress,
    lat: locResult.lat,
    lng: locResult.lng,
    createdAt: "Just now",
    reportedBy: "Live Intake",
    hasPhoto: Boolean(req.imageBase64),
    photoPreview: req.imageBase64
      ? `data:${req.imageMimeType || "image/jpeg"};base64,${req.imageBase64}`
      : undefined,
    assignedVolunteerId: chosenVol?.id,
    assignedHubId: chosenHub?.hubId,
    itemsAllocated: allocated,
    actionSteps: [
      chosenVol
        ? `Dispatch ${chosenVol.name} (${chosenVol.vehicle}) via safest route`
        : "Broadcast high-priority alert to nearby volunteers",
      allocated.length > 0 && chosenHub
        ? `Pick up ${allocated.map((a) => `${a.quantity}x ${a.name}`).join(" + ")} from ${chosenHub.hubName}`
        : "Verify on-site safety perimeter before entry",
      locResult.inHazardZone
        ? `Caution: ${locResult.hazardWarning}`
        : "Confirm resident status and mark resolved on arrival",
    ],
    hazardWarning: locResult.hazardWarning ?? undefined,
    agentMode: "demo",
  };

  trace.push({
    id: "step-5",
    stepNumber: 5,
    kind: "decision",
    title: "Tool: commit_dispatch_plan",
    toolName: "commit_dispatch_plan",
    detail: chosenVol
      ? `Dispatched ${chosenVol.name} -> ${incident.address} (${incident.severity.toUpperCase()})`
      : `Posted to Priority Board as OPEN (${incident.severity.toUpperCase()})`,
    durationMs: 65,
  });

  const updatedVolunteers = req.volunteers.map((v) =>
    chosenVol && v.id === chosenVol.id
      ? { ...v, status: "assigned" as const, assignedIncidentId: incidentId }
      : v
  );

  const updatedHubs = req.hubs.map((hub) => {
    if (!chosenHub || hub.id !== chosenHub.hubId) return hub;
    return {
      ...hub,
      items: hub.items.map((item) => {
        const used = allocated.find((a) => a.name === item.name);
        return used
          ? { ...item, quantity: Math.max(0, item.quantity - used.quantity) }
          : item;
      }),
    };
  });

  return {
    incident,
    updatedVolunteers,
    updatedHubs,
    trace,
    mode: "demo",
    modelUsed: "crisispulse-demo-simulator",
    fallbackReason,
  };
}
