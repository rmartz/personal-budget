/**
 * What `pnpm dev:uat` and `pnpm dev:uat:stop` clear, and what they say about it.
 * scripts/dev-uat-cache.mjs decides what may be deleted. Run as a script, this
 * clears the unused caches in the other worktrees: `pnpm dev:uat` starts it in
 * the background.
 */

import { spawn } from "node:child_process";
import { closeSync, openSync, readFileSync } from "node:fs";
import { constants, setPriority } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { clearCache, clearUnusedCaches } from "./dev-uat-cache.mjs";
import { CLEAN_UP_LOG, ROOT } from "./dev-uat-state.mjs";

const SCRIPT = fileURLToPath(import.meta.url);

export function formatSize(bytes) {
  const megabytes = bytes / 1024 ** 2;
  return megabytes < 1024
    ? `${String(Math.ceil(megabytes))} MB`
    : `${(megabytes / 1024).toFixed(1)} GB`;
}

// Clears unused caches in other worktrees in a process of its own, so neither
// its work nor its failure can hold up the server. Returns a function that
// prints what it has done so far.
export function startCleanUp() {
  let running = true;
  try {
    const log = openSync(CLEAN_UP_LOG, "w");
    const child = spawn(process.execPath, [SCRIPT], {
      cwd: ROOT,
      detached: true,
      stdio: ["ignore", log, log],
    });
    closeSync(log);
    const finish = () => {
      running = false;
    };
    child.once("exit", finish);
    child.once("error", finish);
    child.unref();
  } catch (error) {
    return () => {
      console.log(`Couldn't clear unused build caches: ${error.message}`);
    };
  }
  return () => {
    try {
      const done = readFileSync(CLEAN_UP_LOG, "utf8").trim();
      if (done !== "") console.log(done);
    } catch {
      // Only the report is lost.
    }
    if (running) {
      console.log(
        `Still clearing unused build caches in the background. Log: ${CLEAN_UP_LOG}`,
      );
    }
  };
}

// Next.js starts a separate process as its server exits, to send telemetry. It
// runs in the worktree for a moment, as the server's own workers can.
const STRAGGLER_TIMEOUT_MS = 5_000;

// Once the server on `port` is down. Its failure is only reported: the server
// did stop.
export async function clearOwnCache(port, keepCache) {
  if (keepCache) {
    console.log("Kept this worktree's build cache (.next).");
    return;
  }
  const deadline = Date.now() + STRAGGLER_TIMEOUT_MS;
  let result = clearCache(ROOT);
  while (result.kind === "in-use" && Date.now() < deadline) {
    await delay(250);
    result = clearCache(ROOT);
  }
  if (result.kind === "cleared") {
    console.log(
      `Cleared this worktree's build cache (.next, ${formatSize(result.bytes)}). To keep it next time: pnpm dev:uat:stop ${String(port)} --keep-cache`,
    );
  } else if (result.kind !== "none") {
    console.log(`Kept this worktree's build cache (.next): ${result.reason}.`);
  }
}

if (process.argv[1] === SCRIPT) {
  // Leaves the processor to the server that is starting.
  setPriority(constants.priority.PRIORITY_LOW);
  clearUnusedCaches(ROOT, (name, result) => {
    console.log(
      result.kind === "cleared"
        ? `Cleared the unused build cache of worktree ${name} (${formatSize(result.bytes)}).`
        : `Kept the build cache of worktree ${name}: ${result.reason}.`,
    );
  });
}
