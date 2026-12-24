/**
 * The record, lock and process checks behind `pnpm dev:uat` (scripts/dev-uat.mjs).
 *
 * Everything lives in the gitignored `.dev-uat/` folder of this worktree:
 * `<port>.json` records the server's PID, `<port>.log` holds its output, and
 * `<port>.lock` stops two starts on one port from running at once.
 */

import { spawnSync } from "node:child_process";
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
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
    if (Number.isInteger(state.pid) && state.pid > 1)
      return { kind: "ok", state };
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

// True only if the PID's whole command line is this worktree's `next dev` on
// the port, so a recycled PID is never signalled. A UTF-8 locale stops BSD ps
// escaping non-ASCII characters in the path.
export function isOurServer(pid, port) {
  const result = spawnSync("ps", ["-o", "command=", "-p", String(pid)], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "en_US.UTF-8" },
  });
  const expected = [process.execPath, ...serverArgs(port)].join(" ");
  return result.status === 0 && result.stdout.trim() === expected;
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

function lockHolder(port) {
  try {
    return Number(readFileSync(lockPath(port), "utf8"));
  } catch {
    return undefined;
  }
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
    const holder = lockHolder(port);
    if (
      holder !== undefined &&
      Number.isInteger(holder) &&
      holder > 1 &&
      isAlive(holder)
    ) {
      return false;
    }
    if (holder !== undefined) rmSync(lockPath(port), { force: true });
  }
  return false;
}
