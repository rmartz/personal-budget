/**
 * The record, lock and process checks behind `pnpm dev:uat` (scripts/dev-uat.mjs).
 *
 * Everything lives in the gitignored `.dev-uat/` folder of this worktree:
 * `<port>.json` records the server's PID, `<port>.log` holds its output, and
 * `<port>.lock` stops two starts on one port from running at once.
 * `clean-up.log` says what the last start cleared (scripts/dev-uat-cache.mjs).
 */

import { spawnSync } from "node:child_process";
import {
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { connect } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const STATE_DIR = join(ROOT, ".dev-uat");
export const NEXT_BIN = join(
  ROOT,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);
export const HOST = "127.0.0.1";

export const CLEAN_UP_LOG = join(STATE_DIR, "clean-up.log");
export const statePath = (port) => join(STATE_DIR, `${String(port)}.json`);
export const lockPath = (port) => join(STATE_DIR, `${String(port)}.lock`);
export const logPath = (port) => join(STATE_DIR, `${String(port)}.log`);
export const serverArgs = (port) => [
  NEXT_BIN,
  "dev",
  "-p",
  String(port),
  "-H",
  HOST,
];

// { kind: "ok", state } | { kind: "missing" } | { kind: "corrupt" }
export function readState(port) {
  let text;
  try {
    text = readFileSync(statePath(port), "utf8");
  } catch (error) {
    return error.code === "ENOENT" ? { kind: "missing" } : { kind: "corrupt" };
  }
  try {
    const state = JSON.parse(text);
    // The command must be this worktree's `next dev` on this port, under
    // whichever Node binary started it.
    const ownCommand =
      typeof state.command === "string" &&
      state.command.endsWith(` ${serverArgs(port).join(" ")}`);
    if (Number.isInteger(state.pid) && state.pid > 1 && ownCommand) {
      return { kind: "ok", state };
    }
  } catch {
    // Falls through to corrupt.
  }
  return { kind: "corrupt" };
}

// Written to a temporary file and renamed, so a reader never sees half of it.
export function writeState(port, state) {
  const temp = `${statePath(port)}.tmp`;
  writeFileSync(temp, `${JSON.stringify(state, undefined, 2)}\n`);
  renameSync(temp, statePath(port));
}

export function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

// Whether any process in the group `pid` leads or led is left.
export const isGroupAlive = (pid) => isAlive(-pid);

// The command line a server started now runs as. The record keeps the one its
// server was started with, so a later run under another Node binary still
// recognises it.
export const serverCommand = (port) =>
  [process.execPath, ...serverArgs(port)].join(" ");

// True only if the PID's whole command line is still the recorded one, so a
// recycled PID is never signalled. A UTF-8 locale stops BSD ps escaping
// non-ASCII characters in the path.
export function isOurServer({ command, pid }) {
  const result = spawnSync("ps", ["-o", "command=", "-p", String(pid)], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "en_US.UTF-8" },
  });
  return result.status === 0 && result.stdout.trim() === command;
}

function listensOn(host, port) {
  return new Promise((done) => {
    const socket = connect({ host, port });
    socket.once("connect", () => {
      socket.destroy();
      done(true);
    });
    socket.once("error", () => {
      done(false);
    });
  });
}

// Browsers try `<name>.localhost` on ::1 as well as 127.0.0.1.
export async function portInUse(port) {
  const results = await Promise.all(
    [HOST, "::1"].map((host) => listensOn(host, port)),
  );
  return results.includes(true);
}

// A lock written moments ago may not hold its PID yet: `wx` creates the file
// before writing it.
const FRESH_LOCK_MS = 5_000;

function readLock(port) {
  try {
    return readFileSync(lockPath(port), "utf8");
  } catch {
    return undefined;
  }
}

// "held" | "stale" | "gone"
function lockStatus(port, text) {
  let age;
  try {
    age = Date.now() - statSync(lockPath(port)).mtimeMs;
  } catch {
    return "gone";
  }
  const holder = Number(text);
  if (text !== "" && Number.isInteger(holder) && holder > 1) {
    return isAlive(holder) ? "held" : "stale";
  }
  return age < FRESH_LOCK_MS ? "held" : "stale";
}

// One start per port at a time. A lock left by a start that was killed is
// taken over once its PID is gone.
export function takeLock(port) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      writeFileSync(lockPath(port), String(process.pid), { flag: "wx" });
      return true;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    const text = readLock(port);
    if (text === undefined) continue;
    const status = lockStatus(port, text);
    if (status === "held") return false;
    // Only remove the lock if no other start replaced it in the meantime.
    if (status === "stale" && readLock(port) === text) {
      rmSync(lockPath(port), { force: true });
    }
  }
  return false;
}
