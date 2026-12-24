// Start and stop a local `next dev` server for UAT on a `<name>.localhost` host.
//
//   pnpm dev:uat <name> <port>   start, detached; prints the URL once it answers
//   pnpm dev:uat:stop <port>     stop the server `dev:uat` started on that port
//
// The commands are fixed so they can be allowlisted once
// (`Bash(pnpm dev:uat:*)`): each takes exactly its arguments, validates them
// strictly, and never runs anything passed to it. The server's PID and log go
// in the gitignored `.dev-uat/` folder of this worktree. Stop only signals the
// recorded process group, and only after checking that the PID still belongs
// to this worktree's `next dev`; it never kills whatever holds the port.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STATE_DIR = path.join(ROOT, ".dev-uat");
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const HOST = "127.0.0.1";
const READY_TIMEOUT_MS = 180_000;
const STOP_TIMEOUT_MS = 10_000;

// The same rule as the test-user host check: 1–63 lowercase letters, digits
// and hyphens, not starting or ending with a hyphen.
const NAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const PORT_PATTERN = /^3[0-9]{3}$/;

const START_USAGE = "Usage: pnpm dev:uat <name> <port>";
const STOP_USAGE = "Usage: pnpm dev:uat:stop <port>";

function parsePort(value) {
  if (!PORT_PATTERN.test(value)) {
    return {
      error: `Invalid port "${value}": use a whole number from 3000 to 3999.`,
    };
  }
  return { port: Number(value) };
}

export function parseStartArgs(args) {
  if (args.length !== 2) return { error: START_USAGE };
  const [name, portArg] = args;
  if (!NAME_PATTERN.test(name)) {
    return {
      error: `Invalid name "${name}": use 1–63 lowercase letters, digits and hyphens, not starting or ending with a hyphen.`,
    };
  }
  const parsed = parsePort(portArg);
  return "error" in parsed ? parsed : { name, port: parsed.port };
}

export function parseStopArgs(args) {
  if (args.length !== 1) return { error: STOP_USAGE };
  return parsePort(args[0]);
}

const statePath = (port) => path.join(STATE_DIR, `${String(port)}.json`);
const logPath = (port) => path.join(STATE_DIR, `${String(port)}.log`);
const urlFor = (name, port) => `http://${name}.localhost:${String(port)}`;

function readState(port) {
  try {
    const state = JSON.parse(fs.readFileSync(statePath(port), "utf8"));
    return Number.isInteger(state.pid) && state.pid > 1 ? state : undefined;
  } catch {
    return undefined;
  }
}

// True only if the PID is alive and is this worktree's `next dev` on the port,
// so a recycled PID is never signalled.
function isOurServer(pid, port) {
  const result = spawnSync("ps", ["-o", "command=", "-p", String(pid)], {
    encoding: "utf8",
  });
  if (result.status !== 0) return false;
  const command = result.stdout.trim();
  return command.includes(`${NEXT_BIN} dev -p ${String(port)} -H ${HOST}`);
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: HOST, port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      resolve(false);
    });
  });
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const delay = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

async function answers(port) {
  try {
    await fetch(`http://${HOST}:${String(port)}/`, {
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
    return true;
  } catch {
    return false;
  }
}

function logTail(port) {
  try {
    return fs
      .readFileSync(logPath(port), "utf8")
      .split("\n")
      .slice(-20)
      .join("\n");
  } catch {
    return "";
  }
}

async function start(name, port) {
  const existing = readState(port);
  if (existing !== undefined && isOurServer(existing.pid, port)) {
    console.log(
      `A dev server from this worktree is already running on port ${String(port)} (PID ${String(existing.pid)}, started as "${existing.name}").`,
    );
    console.log(urlFor(name, port));
    return 0;
  }
  if (existing !== undefined) fs.rmSync(statePath(port), { force: true });

  if (!fs.existsSync(NEXT_BIN)) {
    console.error(
      "next is not installed here: run `pnpm install --frozen-lockfile` first.",
    );
    return 1;
  }
  if (await portInUse(port)) {
    console.error(
      `Port ${String(port)} is in use by a process this worktree didn't start with dev:uat. Choose another port.`,
    );
    return 1;
  }

  fs.mkdirSync(STATE_DIR, { recursive: true });
  const log = fs.openSync(logPath(port), "w");
  // Detached in its own process group, so it outlives this shell call and
  // stop can signal the server and its workers together.
  const child = spawn(
    process.execPath,
    [NEXT_BIN, "dev", "-p", String(port), "-H", HOST],
    { cwd: ROOT, detached: true, stdio: ["ignore", log, log] },
  );
  fs.closeSync(log);
  if (child.pid === undefined) {
    console.error("Could not start next dev.");
    return 1;
  }
  child.unref();
  fs.writeFileSync(
    statePath(port),
    `${JSON.stringify({ name, pid: child.pid, port, startedAt: new Date().toISOString() }, undefined, 2)}\n`,
  );

  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (!isAlive(child.pid)) {
      fs.rmSync(statePath(port), { force: true });
      console.error(
        `next dev exited before it answered. Log (${logPath(port)}):`,
      );
      console.error(logTail(port));
      return 1;
    }
    if (await answers(port)) {
      console.log(
        `Dev server running on port ${String(port)} (PID ${String(child.pid)}).`,
      );
      console.log(`Log: ${logPath(port)}`);
      console.log(`Stop it with: pnpm dev:uat:stop ${String(port)}`);
      console.log(urlFor(name, port));
      return 0;
    }
    await delay(500);
  }
  console.error(
    `next dev didn't answer within ${String(READY_TIMEOUT_MS / 1000)} s; it is still running. Log: ${logPath(port)}`,
  );
  return 1;
}

async function stop(port) {
  const state = readState(port);
  if (state === undefined) {
    console.log(
      `No dev:uat server is recorded for port ${String(port)} in this worktree.`,
    );
    return 0;
  }
  if (!isOurServer(state.pid, port)) {
    fs.rmSync(statePath(port), { force: true });
    console.log(
      `The dev:uat server on port ${String(port)} (PID ${String(state.pid)}) is no longer running; cleared its record.`,
    );
    return 0;
  }

  const signalGroup = (signal) => {
    try {
      process.kill(-state.pid, signal);
    } catch {
      // The group is already gone.
    }
  };
  signalGroup("SIGTERM");
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  while (isAlive(state.pid) && Date.now() < deadline) await delay(200);
  if (isAlive(state.pid)) signalGroup("SIGKILL");
  fs.rmSync(statePath(port), { force: true });
  console.log(
    `Stopped the dev:uat server on port ${String(port)} (PID ${String(state.pid)}).`,
  );
  return 0;
}

async function main(argv) {
  const [command, ...args] = argv;
  if (command === "start") {
    const parsed = parseStartArgs(args);
    if ("error" in parsed) {
      console.error(parsed.error);
      return 2;
    }
    return start(parsed.name, parsed.port);
  }
  if (command === "stop") {
    const parsed = parseStopArgs(args);
    if ("error" in parsed) {
      console.error(parsed.error);
      return 2;
    }
    return stop(parsed.port);
  }
  console.error(`${START_USAGE}\n${STOP_USAGE}`);
  return 2;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
