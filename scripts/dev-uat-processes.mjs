/**
 * Which running processes are using a worktree, for the build-cache clean-up
 * (scripts/dev-uat-cache.mjs).
 *
 * A process uses a worktree when its working folder, or any file it has open,
 * is inside it or the folder git keeps for it, where a cache is moved to. That
 * finds a dev server, build or Storybook however it was started. One started
 * from another folder is found by its open files: Next.js holds its lock and
 * trace in `.next`, or its compiler in `node_modules`. Anything that can't be
 * told counts as in use, so the cache is kept.
 */

import { spawnSync } from "node:child_process";
import { sep } from "node:path";

import { canonicalPath } from "./dev-uat-worktrees.mjs";

// Programs that sit in a worktree without using its build cache: the shells and
// agent session a command is run from, and the tools its output is piped to.
// Every other program counts as using it.
const HARMLESS_PROGRAMS = new Set([
  "bash",
  "cat",
  "claude",
  "disclaimer",
  "fish",
  "gh",
  "git",
  "grep",
  "head",
  "lsof",
  "mdworker_shared",
  "ps",
  "sh",
  "sleep",
  "tail",
  "tee",
  "zsh",
]);

// Parses `lsof -Fpcn`: a line per field, its first character naming the field.
export function parseLsof(output) {
  const processes = [];
  for (const line of output.split("\n")) {
    const value = line.slice(1);
    const current = processes.at(-1);
    if (line.startsWith("p")) {
      processes.push({ name: "", paths: [], pid: Number(value) });
    } else if (line.startsWith("c") && current) {
      current.name = value;
    } else if (line.startsWith("n/") && current) {
      current.paths.push(value);
    }
  }
  return processes;
}

// Every process this user can see with its open files, or undefined if the
// list can't be trusted. `-n -P` skip name lookups, which took it from 0.2 to
// 17 seconds.
export function listProcesses() {
  const result = spawnSync("lsof", ["-w", "-n", "-P", "+c", "0", "-Fpcn"], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "en_US.UTF-8" },
    maxBuffer: 256 * 1024 * 1024,
    timeout: 30_000,
  });
  if (result.error || result.status !== 0) return undefined;
  const processes = parseLsof(result.stdout);
  // A list without this very process and its working folder is incomplete.
  const self = processes.find(({ pid }) => pid === process.pid);
  return self?.paths.includes(canonicalPath(process.cwd()))
    ? processes
    : undefined;
}

// This process and those it was started from, such as `pnpm dev:uat:stop`.
export function ownProcessIds() {
  const { stdout } = spawnSync("ps", ["-axo", "pid=,ppid="], {
    encoding: "utf8",
  });
  const parents = new Map(
    (stdout ?? "")
      .trim()
      .split("\n")
      .map((line) => line.trim().split(/\s+/).map(Number)),
  );
  const own = new Set();
  for (let pid = process.pid; pid > 1 && !own.has(pid);) {
    own.add(pid);
    pid = parents.get(pid) ?? 0;
  }
  return own;
}

// Why a worktree counts as in use, or undefined if nothing is using it.
// `folders` are the worktree and the folder git keeps for it, where a cache is
// moved to: lsof reports an open file where it is now, so a server that opened
// the cache just before it was moved shows only there. `processes` is what
// listProcesses returned.
export function describeUse(folders, processes, ignoredPids) {
  // lsof escapes other characters, so a path with them might never match.
  const matchable = folders.every((folder) => /^[ -[\]-~]+$/.test(folder));
  if (processes === undefined || !matchable) {
    return "couldn't check which processes are running there";
  }
  const inside = (path) =>
    folders.some(
      (folder) => path === folder || path.startsWith(`${folder}${sep}`),
    );
  const user = processes.find(
    ({ name, paths, pid }) =>
      !ignoredPids.has(pid) &&
      !HARMLESS_PROGRAMS.has(name) &&
      paths.some(inside),
  );
  return user && `${user.name} (PID ${String(user.pid)}) is running there`;
}
