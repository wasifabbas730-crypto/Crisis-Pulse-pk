export type HazardId = "flood" | "blackout" | "heatwave";

export type RoleView = "coordinator" | "citizen" | "volunteer";

export type Severity = "critical" | "high" | "medium";

export type IncidentStatus = "open" | "dispatched" | "en_route" | "resolved";

export type IncidentCategory =
  | "medical"
  | "rescue"
  | "power"
  | "water_food"
  | "shelter"
  | "hazard";

export interface SupplyItem {
  name: string;
  quantity: number;
  unit: string;
}

export interface SupplyHub {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  items: SupplyItem[];
}

export interface Volunteer {
  id: string;
  name: string;
  skills: IncidentCategory[];
  vehicle: string;
  status: "available" | "assigned";
  lat: number;
  lng: number;
  etaBaseMin: number;
  assignedIncidentId?: string;
}

export interface HazardZone {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  lat: number;
  lng: number;
  radiusMeters: number;
  keywords: string[];
}

export interface Incident {
  id: string;
  title: string;
  summary: string;
  rawReport: string;
  severity: Severity;
  category: IncidentCategory;
  status: IncidentStatus;
  address: string;
  lat: number;
  lng: number;
  createdAt: string;
  reportedBy: string;
  hasPhoto?: boolean;
  photoPreview?: string;
  assignedVolunteerId?: string;
  assignedHubId?: string;
  itemsAllocated: { name: string; quantity: number }[];
  actionSteps: string[];
  hazardWarning?: string;
  agentMode?: "gemini" | "demo";
}

export interface AgentTraceStep {
  id: string;
  stepNumber: number;
  kind: "thinking" | "tool_call" | "tool_result" | "decision";
  title: string;
  detail: string;
  toolName?: string;
  payload?: Record<string, unknown>;
  durationMs?: number;
}

export interface SamplePrompt {
  id: string;
  label: string;
  text: string;
  badge: string;
  samplePhotoType?: "flooded_street" | "downed_line" | "heat_shelter";
}

export interface ScenarioData {
  id: HazardId;
  name: string;
  subtitle: string;
  center: [number, number];
  zoom: number;
  hazardZones: HazardZone[];
  volunteers: Volunteer[];
  hubs: SupplyHub[];
  incidents: Incident[];
  samplePrompts: SamplePrompt[];
}

export interface DispatchApiRequest {
  reportText: string;
  imageBase64?: string;
  imageMimeType?: string;
  scenarioId: HazardId;
  volunteers: Volunteer[];
  hubs: SupplyHub[];
  hazardZones: HazardZone[];
  customApiKey?: string;
  useEnterpriseExpress?: boolean;
  forceDemoMode?: boolean;
}

export interface DispatchApiResponse {
  incident: Incident;
  updatedVolunteers: Volunteer[];
  updatedHubs: SupplyHub[];
  trace: AgentTraceStep[];
  mode: "gemini" | "demo";
  modelUsed: string;
  fallbackReason?: string;
}
