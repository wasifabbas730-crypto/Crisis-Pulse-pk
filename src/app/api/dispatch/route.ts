import { NextRequest, NextResponse } from "next/server";
import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
} from "@google/genai";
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
} from "@/lib/agentTools";
import { runDemoDispatchAgent } from "@/lib/demoAgent";
import { readDb, saveScenarioToDb } from "@/lib/store";

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "check_hazard_zone",
    description:
      "Resolves a street address or location hint into coordinates and checks if it lies inside an active hazard zone.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        locationHint: {
          type: Type.STRING,
          description: "Street name, intersection, or landmark from the report.",
        },
      },
      required: ["locationHint"],
    },
  },
  {
    name: "find_nearest_volunteers",
    description:
      "Finds available nearby volunteers sorted by skill match and distance to the incident coordinates.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description:
            "Primary category: medical, rescue, power, water_food, shelter, or hazard.",
        },
        lat: { type: Type.NUMBER, description: "Incident latitude." },
        lng: { type: Type.NUMBER, description: "Incident longitude." },
      },
      required: ["category", "lat", "lng"],
    },
  },
  {
    name: "check_supply_inventory",
    description:
      "Queries nearby emergency supply hubs for needed items such as insulin, water, batteries, sandbags, cones, blankets, or electrolyte packs.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        neededKeywords: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Keywords for required supplies.",
        },
        lat: { type: Type.NUMBER, description: "Incident latitude." },
        lng: { type: Type.NUMBER, description: "Incident longitude." },
      },
      required: ["neededKeywords", "lat", "lng"],
    },
  },
  {
    name: "commit_dispatch_plan",
    description:
      "Commits the final triage classification, matched volunteer, allocated supplies, and field action checklist.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Short clear incident headline (max 8 words)." },
        summary: { type: Type.STRING, description: "Plain-language 1-2 sentence situation summary." },
        severity: { type: Type.STRING, description: "critical, high, or medium." },
        category: {
          type: Type.STRING,
          description: "medical, rescue, power, water_food, shelter, or hazard.",
        },
        address: { type: Type.STRING, description: "Resolved street address or intersection." },
        lat: { type: Type.NUMBER, description: "Resolved latitude." },
        lng: { type: Type.NUMBER, description: "Resolved longitude." },
        volunteerId: {
          type: Type.STRING,
          description: "ID of best available volunteer, or empty string if none available.",
        },
        hubId: {
          type: Type.STRING,
          description: "ID of supply hub to pull supplies from, or empty string if none needed.",
        },
        itemsAllocated: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
            },
            required: ["name", "quantity"],
          },
          description: "Supplies reserved from the chosen hub.",
        },
        actionSteps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2-4 clear, actionable steps for the responder.",
        },
        hazardWarning: {
          type: Type.STRING,
          description: "Safety warning if near/inside a hazard zone, otherwise empty.",
        },
      },
      required: [
        "title",
        "summary",
        "severity",
        "category",
        "address",
        "lat",
        "lng",
        "actionSteps",
      ],
    },
  },
];

function persistDispatchResult(
  scenarioId: DispatchApiRequest["scenarioId"],
  result: DispatchApiResponse
) {
  const db = readDb();
  const sc = db[scenarioId];
  if (!sc) return;
  saveScenarioToDb(scenarioId, {
    ...sc,
    incidents: [result.incident, ...sc.incidents],
    volunteers: result.updatedVolunteers,
    hubs: result.updatedHubs,
  });
}

export async function POST(req: NextRequest) {
  let body: DispatchApiRequest;
  try {
    body = (await req.json()) as DispatchApiRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body.reportText || !body.reportText.trim()) {
    return NextResponse.json(
      { error: "Please enter a report message or select a sample scenario." },
      { status: 400 }
    );
  }

  const apiKey = body.customApiKey?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";
  const useEnterprise =
    body.useEnterpriseExpress ??
    process.env.GOOGLE_GENAI_USE_ENTERPRISE === "true";

  if (body.forceDemoMode || !apiKey) {
    const demoResult = runDemoDispatchAgent(
      body,
      !apiKey ? "No API key configured — running local Agent Simulator." : undefined
    );
    persistDispatchResult(body.scenarioId, demoResult);
    return NextResponse.json(demoResult);
  }

  try {
    const ai = useEnterprise
      ? new GoogleGenAI({ apiKey, enterprise: true })
      : new GoogleGenAI({ apiKey });

    const modelName = "gemini-4-hydrogen";
    const center = SCENARIO_CENTERS[body.scenarioId] ?? SCENARIO_CENTERS.flood;
    const trace: AgentTraceStep[] = [];
    let stepCounter = 1;

    trace.push({
      id: `step-${stepCounter}`,
      stepNumber: stepCounter++,
      kind: "thinking",
      title: `Gemini (${modelName}) reading intake` + (body.imageBase64 ? " + photo" : ""),
      detail: "Inspecting report urgency, location clues, and multimodal photo context.",
    });

    const userParts: Part[] = [];
    if (body.imageBase64) {
      userParts.push({
        inlineData: {
          data: body.imageBase64,
          mimeType: body.imageMimeType || "image/jpeg",
        },
      });
    }
    userParts.push({
      text: [
        `Active Scenario: ${body.scenarioId.toUpperCase()}`,
        `Incoming Citizen Report: "${body.reportText.trim()}"`,
        "Follow this exact workflow using your tools:",
        "1) Call check_hazard_zone with the location hint from the report.",
        "2) Call find_nearest_volunteers with the inferred category and resolved coordinates.",
        "3) Call check_supply_inventory with any supplies likely needed.",
        "4) Finally call commit_dispatch_plan with the complete verified dispatch decision.",
      ].join("\n"),
    });

    const history: Content[] = [{ role: "user", parts: userParts }];
    let committedArgs: Record<string, unknown> | null = null;
    let lastHazardWarning: string | undefined;

    for (let turn = 0; turn < 6; turn++) {
      const t0 = Date.now();
      const response = await ai.models.generateContent({
        model: modelName,
        contents: history,
        config: {
          systemInstruction:
            "You are CrisisPulse, an autonomous emergency mutual-aid dispatch agent. Always verify location/hazards, check volunteer proximity/skills, and check supply hub inventory via tools before calling commit_dispatch_plan. Be concise, accurate, and safety-first.",
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        },
      });

      const elapsed = Date.now() - t0;
      const calls = response.functionCalls;

      if (!calls || calls.length === 0) {
        if (committedArgs) break;
        // Ask model once to call commit_dispatch_plan if it replied with plain text early
        if (response.candidates?.[0]?.content) {
          history.push(response.candidates[0].content);
        }
        history.push({
          role: "user",
          parts: [
            {
              text: "Now call commit_dispatch_plan with all gathered tool results to finalize the dispatch.",
            },
          ],
        });
        continue;
      }

      if (response.candidates?.[0]?.content) {
        history.push(response.candidates[0].content);
      }

      const responseParts: Part[] = [];

      for (const call of calls) {
        const args = (call.args ?? {}) as Record<string, unknown>;
        let toolResult: Record<string, unknown> = {};

        if (call.name === "check_hazard_zone") {
          const hint = String(args.locationHint ?? body.reportText);
          const res = resolveLocationTool(hint, body.hazardZones, center);
          if (res.hazardWarning) lastHazardWarning = res.hazardWarning;
          toolResult = res;
          trace.push({
            id: `step-${stepCounter}`,
            stepNumber: stepCounter++,
            kind: "tool_call",
            title: "Tool: check_hazard_zone",
            toolName: call.name,
            detail: `Resolved "${res.resolvedAddress}" (${res.lat}, ${res.lng})${
              res.inHazardZone ? ` · Hazard: ${res.hazardName}` : " · Clear"
            }`,
            payload: res,
            durationMs: elapsed,
          });
        } else if (call.name === "find_nearest_volunteers") {
          const cat = (String(args.category ?? "rescue") as IncidentCategory) || "rescue";
          const lat = Number(args.lat ?? center[0]);
          const lng = Number(args.lng ?? center[1]);
          const res = findNearestVolunteersTool(cat, lat, lng, body.volunteers);
          toolResult = res;
          const top = res.candidates[0];
          trace.push({
            id: `step-${stepCounter}`,
            stepNumber: stepCounter++,
            kind: "tool_call",
            title: "Tool: find_nearest_volunteers",
            toolName: call.name,
            detail: top
              ? `Best match: ${top.name} (${top.vehicle}) · ${top.distanceKm} km, ~${top.etaMinutes} min ETA`
              : "No idle volunteers available right now",
            payload: res,
            durationMs: elapsed,
          });
        } else if (call.name === "check_supply_inventory") {
          const keywords = Array.isArray(args.neededKeywords)
            ? args.neededKeywords.map(String)
            : [];
          const lat = Number(args.lat ?? center[0]);
          const lng = Number(args.lng ?? center[1]);
          const res = checkSupplyInventoryTool(keywords, lat, lng, body.hubs);
          toolResult = res;
          const topHub = res.hubs[0];
          trace.push({
            id: `step-${stepCounter}`,
            stepNumber: stepCounter++,
            kind: "tool_call",
            title: "Tool: check_supply_inventory",
            toolName: call.name,
            detail: topHub
              ? `Nearest stocked hub: ${topHub.hubName} (${topHub.distanceKm} km)`
              : "Checked hubs",
            payload: { hub: topHub?.hubName, matchingItems: topHub?.matchingItems },
            durationMs: elapsed,
          });
        } else if (call.name === "commit_dispatch_plan") {
          committedArgs = args;
          toolResult = { status: "committed" };
          trace.push({
            id: `step-${stepCounter}`,
            stepNumber: stepCounter++,
            kind: "decision",
            title: "Tool: commit_dispatch_plan",
            toolName: call.name,
            detail: `Committed ${String(args.severity ?? "high").toUpperCase()} dispatch: ${String(
              args.title ?? "Incident"
            )}`,
            durationMs: elapsed,
          });
        }

        responseParts.push({
          functionResponse: {
            name: call.name ?? "unknown_tool",
            response: { result: toolResult },
          },
        });
      }

      history.push({ role: "user", parts: responseParts });
      if (committedArgs) break;
    }

    if (!committedArgs) {
      const fallback = runDemoDispatchAgent(
        body,
        "Gemini completed reasoning without calling final commit tool — used safe local fallback."
      );
      persistDispatchResult(body.scenarioId, fallback);
      return NextResponse.json(fallback);
    }

    const validCategories: IncidentCategory[] = [
      "medical",
      "rescue",
      "power",
      "water_food",
      "shelter",
      "hazard",
    ];
    const validSeverities: Severity[] = ["critical", "high", "medium"];

    const rawCat = String(committedArgs.category ?? "rescue") as IncidentCategory;
    const rawSev = String(committedArgs.severity ?? "high") as Severity;
    const category = validCategories.includes(rawCat) ? rawCat : "rescue";
    const severity = validSeverities.includes(rawSev) ? rawSev : "high";

    const chosenVolunteerId = String(committedArgs.volunteerId ?? "").trim();
    const matchedVolunteer = body.volunteers.find(
      (v) => v.id === chosenVolunteerId && v.status === "available"
    );

    const chosenHubId = String(committedArgs.hubId ?? "").trim();
    const matchedHub = body.hubs.find((h) => h.id === chosenHubId);

    const rawItems = Array.isArray(committedArgs.itemsAllocated)
      ? committedArgs.itemsAllocated
      : [];
    const itemsAllocated = rawItems
      .map((entry) => {
        const obj = entry as Record<string, unknown>;
        return {
          name: String(obj.name ?? ""),
          quantity: Math.max(1, Number(obj.quantity ?? 1)),
        };
      })
      .filter((item) => item.name.length > 0);

    const incidentId = `inc-${Date.now().toString().slice(-5)}`;
    const incident: Incident = {
      id: incidentId,
      title: String(committedArgs.title ?? "Community Dispatch Request"),
      summary: String(committedArgs.summary ?? body.reportText.trim()),
      rawReport: body.reportText.trim(),
      severity,
      category,
      status: matchedVolunteer ? "dispatched" : "open",
      address: String(committedArgs.address ?? "Downtown Sector"),
      lat: Number(committedArgs.lat ?? center[0]),
      lng: Number(committedArgs.lng ?? center[1]),
      createdAt: "Just now",
      reportedBy: "Live Intake",
      hasPhoto: Boolean(body.imageBase64),
      photoPreview: body.imageBase64
        ? `data:${body.imageMimeType || "image/jpeg"};base64,${body.imageBase64}`
        : undefined,
      assignedVolunteerId: matchedVolunteer?.id,
      assignedHubId: matchedHub?.id,
      itemsAllocated,
      actionSteps: Array.isArray(committedArgs.actionSteps)
        ? committedArgs.actionSteps.map(String).slice(0, 5)
        : ["Verify on-site conditions and assist resident"],
      hazardWarning:
        String(committedArgs.hazardWarning ?? "").trim() || lastHazardWarning,
      agentMode: "gemini",
    };

    const updatedVolunteers = body.volunteers.map((v) =>
      matchedVolunteer && v.id === matchedVolunteer.id
        ? { ...v, status: "assigned" as const, assignedIncidentId: incidentId }
        : v
    );

    const updatedHubs = body.hubs.map((hub) => {
      if (!matchedHub || hub.id !== matchedHub.id) return hub;
      return {
        ...hub,
        items: hub.items.map((item) => {
          const used = itemsAllocated.find(
            (a) => a.name.toLowerCase() === item.name.toLowerCase()
          );
          return used
            ? { ...item, quantity: Math.max(0, item.quantity - used.quantity) }
            : item;
        }),
      };
    });

    const result: DispatchApiResponse = {
      incident,
      updatedVolunteers,
      updatedHubs,
      trace,
      mode: "gemini",
      modelUsed: modelName,
    };

    persistDispatchResult(body.scenarioId, result);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gemini API error";
    const fallback = runDemoDispatchAgent(
      body,
      `Gemini API unavailable (${message.slice(0, 90)}) — switched cleanly to Demo Simulator.`
    );
    persistDispatchResult(body.scenarioId, fallback);
    return NextResponse.json(fallback);
  }
}
