/**
 * What `pnpm dev:uat` and `pnpm dev:uat:stop` clear, and what they say about it.
 * scripts/dev-uat-cache.mjs decides what may be deleted. Run as a script on a
 * worktree, this clears the unused caches in the other ones: `pnpm dev:uat`
 * starts it in the background.
 */

import { spawn } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { constants, setPriority } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { clearCache, clearUnusedCaches } from "./dev-uat-cache.mjs";
import { listProcesses } from "./dev-uat-processes.mjs";
import { ROOT } from "./dev-uat-state.mjs";
import { stateDirOf } from "./dev-uat-worktrees.mjs";

const SCRIPT = fileURLToPath(import.meta.url);

export function formatSize(bytes) {
  const megabytes = bytes / 1024 ** 2;
  return megabytes < 1024
    ? `${String(Math.ceil(megabytes))} MB`
    : `${(megabytes / 1024).toFixed(1)} GB`;
}

const logOf = (root) => join(stateDirOf(root), "clean-up.log");

// Clears unused caches in other worktrees in a process of its own, so neither
// its work nor its failure can hold up the server. Returns a function that
// prints what it has done so far.
export function startCleanUp(root = ROOT) {
  const log = logOf(root);
  let running = true;
  try {
    writeFileSync(log, "");
    // Its folder is outside every worktree, and it opens the log only to add a
    // line. Otherwise it would count as using this worktree, and a stop would
    // keep the cache.
    const child = spawn(process.execPath, [SCRIPT, root], {
      cwd: "/",
      detached: true,
      stdio: "ignore",
    });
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
      const done = readFileSync(log, "utf8").trim();
      if (done !== "") console.log(done);
    } catch {
      // Only the report is lost.
    }
    if (running) {
      console.log(
        `Still clearing unused build caches in the background. Log: ${log}`,
      );
    }
  };
}

// Next.js starts a separate process as its server exits, to send telemetry. It
// runs in the worktree for a moment, as the server's own workers can.
const STRAGGLER_TIMEOUT_MS = 5_000;

// Once the server is down. Returns whether a later stop could still clear the
// cache. A failure is only reported: the server did stop.
export async function clearOwnCache(
  keepCache,
  {
    processLister = listProcesses,
    root = ROOT,
    timeoutMs = STRAGGLER_TIMEOUT_MS,
  } = {},
) {
  if (keepCache) {
    console.log("Kept this worktree's build cache (.next).");
    return false;
  }
  const deadline = Date.now() + timeoutMs;
  let result = clearCache(root, processLister);
  while (result.kind === "in-use" && Date.now() < deadline) {
    await delay(250);
    result = clearCache(root, processLister);
  }
  if (result.kind === "cleared") {
    console.log(
      `Cleared this worktree's build cache (.next, ${formatSize(result.bytes)}). To keep it when only restarting, add --keep-cache.`,
    );
  } else if (result.kind === "in-use") {
    console.log(
      `Kept this worktree's build cache (.next): ${result.reason}. To clear it, run this command again when nothing is running there.`,
    );
  } else if (result.kind === "kept") {
    console.log(`Kept this worktree's build cache (.next): ${result.reason}.`);
  }
  return result.kind === "in-use";
}

function runCleanUp(root) {
  const say = (line) => {
    appendFileSync(logOf(root), `${line}\n`);
  };
  try {
    // Leaves the processor to the server that is starting.
    setPriority(constants.priority.PRIORITY_LOW);
    clearUnusedCaches(root, (name, result) => {
      say(
        result.kind === "cleared"
          ? `Cleared the unused build cache of worktree ${name} (${formatSize(result.bytes)}).`
          : `Kept the build cache of worktree ${name}: ${result.reason}.`,
      );
    });
  } catch (error) {
    say(`Couldn't clear unused build caches: ${error.message}`);
  }
}

if (process.argv[1] === SCRIPT && process.argv[2]) runCleanUp(process.argv[2]);
