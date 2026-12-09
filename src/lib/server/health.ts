import type { HouseSnapshot } from "@/lib/contracts";

export interface HealthResponse {
  status: "ok";
  service: "the-house";
  snapshot: {
    available: boolean;
    generatedAt: string | null;
    source: HouseSnapshot["source"];
  };
}

export function getHealthResponse(snapshot: HouseSnapshot): HealthResponse {
  return {
    status: "ok",
    service: "the-house",
    snapshot: {
      available: snapshot.generatedAt !== null,
      generatedAt: snapshot.generatedAt,
      source: snapshot.source,
    },
  };
}
