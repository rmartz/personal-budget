#!/usr/bin/env node
/**
 * Start and stop a local `next dev` server for UAT on a `<name>.localhost` host.
 *
 *   pnpm dev:uat <name> <port>   start, detached; prints the URL once it answers
 *                                and clears unused build caches in other worktrees
 *   pnpm dev:uat:stop <port>     stop the server `dev:uat` started on that port
 *                                and delete this worktree's build cache, unless
 *                                --keep-cache follows the port
 *
 * The commands are fixed so they can be allowlisted once: each takes exactly
 * its arguments (scripts/dev-uat-args.mjs) and never runs anything passed to
 * it. The server's record and log go in the gitignored `.dev-uat/` folder of
 * this worktree. Stop signals only the recorded process group, after checking
 * that the PID's command line is still exactly this worktree's `next dev` on
 * that port; it never kills whatever else holds the port. What may be cleared,
 * and when, is in scripts/dev-uat-cache.mjs.
 */

import { spawn } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { fileURLToPath } from "node:url";

import {
  parseStartArgs,
  parseStopArgs,
  START_USAGE,
  STOP_USAGE,
} from "./dev-uat-args.mjs";
import { clearCache, formatSize } from "./dev-uat-cache.mjs";
import {
  CLEAN_UP_LOG,
  HOST,
  isAlive,
  isGroupAlive,
  isOurServer,
  lockPath,
  logPath,
  NEXT_BIN,
  portInUse,
  readState,
  ROOT,
  serverArgs,
  serverCommand,
  STATE_DIR,
  statePath,
  takeLock,
  writeState,
} from "./dev-uat-state.mjs";

// Under the Bash tool's default 120 s timeout, so the wait is never cut off.
const READY_TIMEOUT_MS = 110_000;
const STOP_TIMEOUT_MS = 10_000;
const CLEAN_UP_SCRIPT = fileURLToPath(
  new URL("dev-uat-cache.mjs", import.meta.url),
);

const urlFor = (name, port) => `http://${name}.localhost:${String(port)}`;
const delay = (ms) =>
  new Promise((done) => {
    setTimeout(done, ms);
  });

async function waitUntilReady(port, isRunning) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (!isRunning()) return "exited";
    try {
      const response = await fetch(`http://${HOST}:${String(port)}/`, {
        redirect: "manual",
        signal: AbortSignal.timeout(Math.max(deadline - Date.now(), 1)),
      });
      // Free the keep-alive connection, so this command exits at once.
      await response.body?.cancel();
      return "ready";
    } catch {
      await delay(500);
    }
  }
  return "timeout";
}

// A record that is unreadable, or not one this worktree's dev:uat wrote (from
// an older version, or a worktree that has moved). Its server may still run.
const unrecognisedRecord = (port) =>
  `${statePath(port)} isn't a dev:uat record this worktree recognises, so dev:uat can't tell which process is its server. Stop any server still on the port yourself (find it with: lsof -nP -iTCP:${String(port)} -sTCP:LISTEN), then delete that file.`;

function report(outcome, name, port, pid) {
  if (outcome === "ready") {
    console.log(
      `Dev server running on port ${String(port)} (PID ${String(pid)}).`,
    );
    console.log(`Log: ${logPath(port)}`);
    console.log(`Stop it with: pnpm dev:uat:stop ${String(port)}`);
    console.log(urlFor(name, port));
    return 0;
  }
  if (outcome === "exited") {
    console.error(
      `next dev exited before it answered. Log (${logPath(port)}):`,
    );
    console.error(
      readFileSync(logPath(port), "utf8").split("\n").slice(-20).join("\n"),
    );
    return 1;
  }
  console.error(
    `next dev hasn't answered yet but is still running. Run the same command again to keep waiting. Log: ${logPath(port)}`,
  );
  return 1;
}

// Clears unused caches in other worktrees in a process of its own, so neither
// its work nor its failure can hold up the server. Returns a function that
// prints what it has done so far.
function startCleanUp() {
  let running = true;
  try {
    const log = openSync(CLEAN_UP_LOG, "w");
    const child = spawn(process.execPath, [CLEAN_UP_SCRIPT], {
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

async function startLocked(name, port) {
  const read = readState(port);
  if (read.kind === "corrupt") {
    console.error(unrecognisedRecord(port));
    return 1;
  }
  if (read.kind === "ok" && isOurServer(read.state)) {
    const { pid } = read.state;
    console.log(
      `This worktree's dev server is already on port ${String(port)}; not starting another.`,
    );
    return report(
      await waitUntilReady(port, () => isOurServer(read.state)),
      name,
      port,
      pid,
    );
  }
  if (read.kind === "ok") rmSync(statePath(port), { force: true });

  if (!existsSync(NEXT_BIN)) {
    console.error(
      "next is not installed here: run `pnpm install --frozen-lockfile` first.",
    );
    return 1;
  }
  if (await portInUse(port)) {
    console.error(
      `Port ${String(port)} is in use by a process dev:uat didn't start in this worktree. Choose another port.`,
    );
    return 1;
  }

  const log = openSync(logPath(port), "w");
  // Detached in its own process group, so it outlives this shell call and
  // stop can signal the server and its workers together.
  const child = spawn(process.execPath, serverArgs(port), {
    cwd: ROOT,
    detached: true,
    stdio: ["ignore", log, log],
  });
  closeSync(log);
  let exited = false;
  child.once("exit", () => {
    exited = true;
  });
  child.once("error", () => {
    exited = true;
  });
  if (child.pid === undefined) {
    console.error("Could not start next dev.");
    return 1;
  }
  writeState(port, {
    command: serverCommand(port),
    name,
    pid: child.pid,
    port,
    startedAt: new Date().toISOString(),
  });
  const reportCleanUp = startCleanUp();
  const outcome = await waitUntilReady(port, () => !exited);
  child.unref();
  reportCleanUp();
  if (outcome === "exited") rmSync(statePath(port), { force: true });
  return report(outcome, name, port, child.pid);
}

async function start(name, port) {
  mkdirSync(STATE_DIR, { recursive: true });
  if (!takeLock(port)) {
    console.error(
      `Another dev:uat start on port ${String(port)} is running in this worktree. Wait for it to finish, then run this again. If none is, delete ${lockPath(port)}.`,
    );
    return 1;
  }
  try {
    return await startLocked(name, port);
  } finally {
    rmSync(lockPath(port), { force: true });
  }
}

// Once the server on `port` is down. Its failure is only reported: the server
// did stop.
function clearOwnCache(port, keepCache) {
  if (keepCache) {
    console.log("Kept this worktree's build cache (.next).");
    return;
  }
  const result = clearCache(ROOT);
  if (result.kind === "cleared") {
    console.log(
      `Cleared this worktree's build cache (.next, ${formatSize(result.bytes)}). To keep it next time: pnpm dev:uat:stop ${String(port)} --keep-cache`,
    );
  } else if (result.kind === "kept") {
    console.log(`Kept this worktree's build cache (.next): ${result.reason}.`);
  }
}

async function stop(port, keepCache) {
  const read = readState(port);
  if (read.kind === "corrupt") {
    console.error(unrecognisedRecord(port));
    return 1;
  }
  if (read.kind === "ok" && isOurServer(read.state)) {
    const { pid } = read.state;
    const signalGroup = (signal) => {
      try {
        process.kill(-pid, signal);
      } catch {
        // The group is already gone.
      }
    };
    signalGroup("SIGTERM");
    let deadline = Date.now() + STOP_TIMEOUT_MS;
    while (isAlive(pid) && Date.now() < deadline) await delay(200);
    if (isAlive(pid)) signalGroup("SIGKILL");
    deadline = Date.now() + 2_000;
    while (isAlive(pid) && Date.now() < deadline) await delay(200);
    if (isAlive(pid)) {
      console.error(
        `Could not stop the dev:uat server on port ${String(port)} (PID ${String(pid)}).`,
      );
      return 1;
    }
    rmSync(statePath(port), { force: true });
    console.log(
      `Stopped the dev:uat server on port ${String(port)} (PID ${String(pid)}).`,
    );
    // Its workers can outlive it for a moment, and would count as using the cache.
    deadline = Date.now() + 5_000;
    while (isGroupAlive(pid) && Date.now() < deadline) await delay(100);
    clearOwnCache(port, keepCache);
    return 0;
  }

  console.log(
    `No dev:uat server from this worktree is running on port ${String(port)}.`,
  );
  if (await portInUse(port)) {
    console.log(
      `Another process holds port ${String(port)}; dev:uat:stop leaves it alone. To see it: lsof -nP -iTCP:${String(port)} -sTCP:LISTEN`,
    );
  }
  if (read.kind === "ok") {
    // The server crashed or was stopped another way.
    rmSync(statePath(port), { force: true });
    clearOwnCache(port, keepCache);
  }
  return 0;
}

async function main(argv) {
  const [command, ...args] = argv;
  const parsed =
    command === "start"
      ? parseStartArgs(args)
      : command === "stop"
        ? parseStopArgs(args)
        : undefined;
  if (parsed === undefined || "error" in parsed) {
    console.error(parsed?.error ?? `${START_USAGE}\n${STOP_USAGE}`);
    return 2;
  }
  return "name" in parsed
    ? start(parsed.name, parsed.port)
    : stop(parsed.port, parsed.keepCache);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
