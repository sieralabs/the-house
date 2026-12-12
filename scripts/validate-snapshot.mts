import { readFile } from "node:fs/promises";
import { parseHouseSnapshot } from "../src/lib/contracts.ts";

const path = process.argv[2];
if (!path) throw new Error("Snapshot path is required");

const snapshot = parseHouseSnapshot(JSON.parse(await readFile(path, "utf8")));
if (!process.argv.includes("--allow-legacy") && snapshot.schemaVersion !== 2) throw new Error("snapshot.schemaVersion must be 2");
