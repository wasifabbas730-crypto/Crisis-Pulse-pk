import { NextRequest, NextResponse } from "next/server";
import { readDb, resetScenarioInDb, saveScenarioToDb } from "@/lib/store";
import { HazardId, ScenarioData } from "@/types/crisis";

export async function GET() {
  const scenarios = readDb();
  return NextResponse.json({ scenarios });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action: "save" | "reset";
      scenarioId: HazardId;
      scenario?: ScenarioData;
    };

    if (body.action === "reset" && body.scenarioId) {
      const scenarios = resetScenarioInDb(body.scenarioId);
      return NextResponse.json({ scenarios });
    }

    if (body.action === "save" && body.scenarioId && body.scenario) {
      const scenarios = saveScenarioToDb(body.scenarioId, body.scenario);
      return NextResponse.json({ scenarios });
    }

    return NextResponse.json({ error: "Invalid state update" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
}
