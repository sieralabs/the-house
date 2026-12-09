import fixture from "@/fixtures/pipeline.json";
import { parseHouseSnapshot, type HouseSnapshot } from "@/lib/contracts";
export const snapshot: HouseSnapshot = parseHouseSnapshot(fixture);
