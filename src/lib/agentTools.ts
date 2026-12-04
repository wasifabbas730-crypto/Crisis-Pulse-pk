import {
  HazardId,
  HazardZone,
  IncidentCategory,
  SupplyHub,
  Volunteer,
} from "@/types/crisis";

export const SCENARIO_CENTERS: Record<HazardId, [number, number]> = {
  flood: [24.855, 67.055], // Karachi
  blackout: [31.528, 74.342], // Lahore
  heatwave: [33.704, 73.052], // Islamabad
};

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

const KNOWN_LANDMARKS: {
  keywords: string[];
  address: string;
  lat: number;
  lng: number;
}[] = [
  // Karachi
  {
    keywords: ["nursery", "shahrah", "faisal", "pechs"],
    address: "Nursery Flyover, Shahrah-e-Faisal, Karachi",
    lat: 24.8632,
    lng: 67.0604,
  },
  {
    keywords: ["saddar", "empress", "haroon"],
    address: "Empress Market, Saddar, Karachi",
    lat: 24.8615,
    lng: 67.0292,
  },
  {
    keywords: ["clifton", "teen talwar", "boat basin", "defence"],
    address: "Teen Talwar, Clifton Block 5, Karachi",
    lat: 24.8325,
    lng: 67.0338,
  },
  {
    keywords: ["tariq"],
    address: "Tariq Road, PECHS Block 2, Karachi",
    lat: 24.8685,
    lng: 67.0642,
  },
  // Lahore
  {
    keywords: ["liberty", "gulberg", "main blvd"],
    address: "Liberty Roundabout, Gulberg III, Lahore",
    lat: 31.5112,
    lng: 74.3442,
  },
  {
    keywords: ["mall", "gpo", "canal"],
    address: "GPO Chowk, Mall Road, Lahore",
    lat: 31.5546,
    lng: 74.3245,
  },
  {
    keywords: ["model town", "link"],
    address: "Model Town Link Rd, Lahore",
    lat: 31.4845,
    lng: 74.3265,
  },
  // Islamabad
  {
    keywords: ["blue area", "jinnah"],
    address: "Jinnah Ave, Blue Area, Islamabad",
    lat: 33.7085,
    lng: 73.0525,
  },
  {
    keywords: ["g-9", "karachi company"],
    address: "G-9 Markaz (Karachi Company), Islamabad",
    lat: 33.6885,
    lng: 73.0335,
  },
  {
    keywords: ["f-6", "super market"],
    address: "Super Market, Sector F-6, Islamabad",
    lat: 33.7302,
    lng: 73.0762,
  },
];

export function resolveLocationTool(
  locationHint: string,
  hazardZones: HazardZone[],
  fallbackCenter: [number, number]
) {
  const lower = locationHint.toLowerCase();
  const landmark = KNOWN_LANDMARKS.find((lm) =>
    lm.keywords.some((kw) => lower.includes(kw))
  );

  // Small deterministic offset if unknown so pins stay in the active city
  const hash = Array.from(lower).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const lat = landmark
    ? landmark.lat
    : Number((fallbackCenter[0] + ((hash % 11) - 5) * 0.0022).toFixed(4));
  const lng = landmark
    ? landmark.lng
    : Number((fallbackCenter[1] + (((hash * 7) % 11) - 5) * 0.0024).toFixed(4));
  const resolvedAddress = landmark
    ? landmark.address
    : locationHint || "Local Sector";

  const matchedHazard = hazardZones.find((hz) => {
    const kwMatch = hz.keywords.some((k) => lower.includes(k));
    const distKm = haversineKm(lat, lng, hz.lat, hz.lng);
    return kwMatch || distKm * 1000 <= hz.radiusMeters;
  });

  return {
    resolvedAddress,
    lat,
    lng,
    inHazardZone: Boolean(matchedHazard),
    hazardName: matchedHazard?.name ?? null,
    hazardWarning: matchedHazard?.description ?? null,
  };
}

export function findNearestVolunteersTool(
  category: IncidentCategory,
  lat: number,
  lng: number,
  volunteers: Volunteer[]
) {
  const available = volunteers.filter((v) => v.status === "available");
  const ranked = available
    .map((v) => {
      const distanceKm = haversineKm(lat, lng, v.lat, v.lng);
      const skillMatch = v.skills.includes(category);
      const etaMinutes = Math.max(2, Math.round(v.etaBaseMin + distanceKm * 3.5));
      return {
        id: v.id,
        name: v.name,
        vehicle: v.vehicle,
        skills: v.skills,
        skillMatch,
        distanceKm,
        etaMinutes,
      };
    })
    .sort((a, b) => {
      if (a.skillMatch !== b.skillMatch) return a.skillMatch ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });

  return {
    availableCount: ranked.length,
    candidates: ranked.slice(0, 3),
  };
}

export function checkSupplyInventoryTool(
  neededKeywords: string[],
  lat: number,
  lng: number,
  hubs: SupplyHub[]
) {
  const lowerNeeds = neededKeywords.map((k) => k.toLowerCase());
  const matches = hubs
    .map((hub) => {
      const distanceKm = haversineKm(lat, lng, hub.lat, hub.lng);
      const matchingItems = hub.items.filter((item) => {
        if (item.quantity <= 0) return false;
        const itemName = item.name.toLowerCase();
        return (
          lowerNeeds.length === 0 ||
          lowerNeeds.some((need) =>
            need
              .split(/\s+/)
              .some((word) => word.length > 2 && itemName.includes(word))
          )
        );
      });
      return {
        hubId: hub.id,
        hubName: hub.name,
        address: hub.address,
        distanceKm,
        matchingItems,
        allItemsCount: hub.items.length,
      };
    })
    .sort((a, b) => {
      if (b.matchingItems.length !== a.matchingItems.length) {
        return b.matchingItems.length - a.matchingItems.length;
      }
      return a.distanceKm - b.distanceKm;
    });

  return { hubs: matches };
}
