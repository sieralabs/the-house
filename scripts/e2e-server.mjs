import { cp } from "node:fs/promises";
import { spawn } from "node:child_process";

await cp(".next/static", ".next/standalone/.next/static", { recursive: true, force: true });
try {
  await cp("public", ".next/standalone/public", { recursive: true, force: true });
} catch {
  // The House currently has no public directory; standalone can serve without it.
}

const server = spawn(process.execPath, [".next/standalone/server.js"], {
  stdio: "inherit",
  env: process.env,
});
server.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
