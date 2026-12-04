import fs from "fs";
import path from "path";
import { INITIAL_SCENARIOS } from "@/data/scenarios";
import { HazardId, ScenarioData } from "@/types/crisis";

const DB_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DB_DIR, "crisispulse-db.json");

// In-memory store stays alive even on read-only serverless filesystems
let memoryStore: Record<string, ScenarioData> | null = null;

function cloneDefaults(): Record<string, ScenarioData> {
  return JSON.parse(JSON.stringify(INITIAL_SCENARIOS)) as Record<
    string,
    ScenarioData
  >;
}

export function readDb(): Record<string, ScenarioData> {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw) as Record<string, ScenarioData>;
      if (parsed.flood && parsed.blackout && parsed.heatwave) {
        memoryStore = parsed;
        return memoryStore;
      }
    }
  } catch {
    // Fallback cleanly to defaults
  }
  memoryStore = cloneDefaults();
  writeDb(memoryStore);
  return memoryStore;
}

export function writeDb(data: Record<string, ScenarioData>): void {
  memoryStore = data;
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Read-only filesystem (e.g., serverless); memoryStore remains active
  }
}

export function saveScenarioToDb(
  scenarioId: HazardId,
  scenario: ScenarioData
): Record<string, ScenarioData> {
  const current = readDb();
  const next = {
    ...current,
    [scenarioId]: scenario,
  };
  writeDb(next);
  return next;
}

export function resetScenarioInDb(
  scenarioId: HazardId
): Record<string, ScenarioData> {
  const current = readDb();
  const fresh = cloneDefaults();
  const next = {
    ...current,
    [scenarioId]: fresh[scenarioId],
  };
  writeDb(next);
  return next;
}
