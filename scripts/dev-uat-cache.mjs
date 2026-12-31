/**
 * Clears the `.next` build caches that UAT servers leave behind. The commands
 * use it through scripts/dev-uat-clean-up.mjs.
 *
 * Only a real `.next` folder directly inside a linked worktree that
 * `git worktree list` reports is ever deleted, and only while nothing uses that
 * worktree. When that can't be told, the cache is kept.
 *
 * A server can start at any moment, by any command, so no lock of ours could
 * keep one out. Instead the cache is first renamed into the worktree's
 * `.dev-uat/` folder, in one step, and the processes are checked again: a server
 * that started in between gets its cache back, and a later one makes a new
 * cache. The slow delete never touches a `.next` a server could be reading.
 */

import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
} from "node:fs";
import { join, relative } from "node:path";

import {
  describeUse,
  listProcesses,
  ownProcessIds,
} from "./dev-uat-processes.mjs";
import { isAlive, isOurServer } from "./dev-uat-state.mjs";
import {
  canonicalPath,
  isRealDirectory,
  lastUsed,
  listEntries,
  listWorktrees,
  lstat,
  sizeOf,
  stateDirOf,
} from "./dev-uat-worktrees.mjs";

export const UNUSED_DAYS = 3;
const UNUSED_MS = UNUSED_DAYS * 24 * 60 * 60 * 1000;

const LEFTOVER_PATTERN = /^cleared-next-([0-9]+)$/;

// A record of a server that still runs, or one that can't be read.
function describeRecord(worktree) {
  const dir = stateDirOf(worktree);
  for (const entry of listEntries(dir).filter((name) =>
    name.endsWith(".json"),
  )) {
    try {
      const { command, pid } = JSON.parse(
        readFileSync(join(dir, entry), "utf8"),
      );
      if (typeof command !== "string" || !Number.isInteger(pid)) {
        return `can't read its record .dev-uat/${entry}`;
      }
      if (isAlive(pid) && isOurServer({ command, pid })) {
        return `its dev:uat server (PID ${String(pid)}) is running`;
      }
    } catch {
      return `can't read its record .dev-uat/${entry}`;
    }
  }
  return undefined;
}

function makeUseCheck(processLister) {
  const ownPids = ownProcessIds();
  return (worktree) => {
    try {
      return (
        describeRecord(worktree) ??
        describeUse(worktree, processLister(), ownPids)
      );
    } catch (error) {
      return `couldn't check what is running there (${error.message})`;
    }
  };
}

// Deletes a cache that was already moved aside. rmSync removes a symlink
// inside it, not what the symlink points to.
function deleteMoved(path) {
  const bytes = sizeOf(path);
  rmSync(path, { force: true, maxRetries: 3, recursive: true });
  return bytes;
}

// Caches moved aside but not deleted: the clean-up was cut off, or a new server
// had already made its own cache.
function clearLeftovers(worktree, findUse) {
  const leftovers = listEntries(stateDirOf(worktree)).filter((entry) => {
    const pid = LEFTOVER_PATTERN.exec(entry)?.[1];
    return (
      pid !== undefined &&
      isRealDirectory(join(stateDirOf(worktree), entry)) &&
      (Number(pid) === process.pid || !isAlive(Number(pid)))
    );
  });
  if (leftovers.length === 0 || findUse(worktree) !== undefined) return 0;
  return leftovers.reduce(
    (total, entry) => total + deleteMoved(join(stateDirOf(worktree), entry)),
    0,
  );
}

// Moves the cache aside and deletes it. `worktree` must come from listWorktrees.
function clearWorktree(worktree, findUse) {
  const cache = join(worktree, ".next");
  const stats = lstat(cache);
  if (stats === undefined) return { kind: "none" };
  if (!stats.isDirectory()) {
    return { kind: "kept", reason: ".next isn't a real folder" };
  }
  const use = findUse(worktree);
  if (use !== undefined) return { kind: "in-use", reason: use };

  const stateDir = stateDirOf(worktree);
  mkdirSync(stateDir, { recursive: true });
  if (!isRealDirectory(stateDir)) {
    return { kind: "kept", reason: ".dev-uat isn't a real folder" };
  }
  const moved = join(stateDir, `cleared-next-${String(process.pid)}`);
  try {
    renameSync(cache, moved);
  } catch (error) {
    // Another clean-up took it first.
    if (error.code === "ENOENT") return { kind: "none" };
    throw error;
  }
  const newUse = findUse(worktree);
  if (newUse !== undefined) {
    try {
      renameSync(moved, cache);
    } catch {
      // The new server already made its own cache. A later clean-up deletes
      // this one, once nothing runs here.
    }
    return { kind: "in-use", reason: newUse };
  }
  let bytes;
  try {
    bytes = deleteMoved(moved);
  } catch (error) {
    // A later clean-up deletes the rest.
    return {
      kind: "kept",
      reason: `only part of it could be deleted (${error.message})`,
    };
  }
  try {
    // Only succeeds if it is empty.
    rmdirSync(stateDir);
  } catch {
    // It holds this worktree's records and logs.
  }
  return { bytes, kind: "cleared" };
}

const addLeftover = (result, leftover) =>
  leftover > 0 && (result.kind === "cleared" || result.kind === "none")
    ? { bytes: leftover + (result.bytes ?? 0), kind: "cleared" }
    : result;

const attempt = (clear) => {
  try {
    return clear();
  } catch (error) {
    return { kind: "kept", reason: `clearing it failed: ${error.message}` };
  }
};

/**
 * Clears one worktree's cache, whatever its age. Never throws. Returns
 * { kind: "cleared", bytes }, { kind: "none" } if there was no cache, or a kept
 * cache's { kind, reason }: "in-use" while something runs in the worktree, else
 * "kept".
 */
export function clearCache(root, processLister = listProcesses) {
  return attempt(() => {
    const worktree = canonicalPath(root);
    if (!listWorktrees(worktree).linked.includes(worktree)) {
      return { kind: "kept", reason: "this isn't a linked worktree" };
    }
    const findUse = makeUseCheck(processLister);
    const leftover = clearLeftovers(worktree, findUse);
    const result = clearWorktree(worktree, findUse);
    return addLeftover(result, leftover);
  });
}

/**
 * Clears the caches in this repository's other worktrees that nothing uses and
 * nothing has used for UNUSED_DAYS. Calls `report(name, result)` for each one
 * that was cleared, or that was old enough but couldn't be.
 */
export function clearUnusedCaches(root, report, processLister = listProcesses) {
  const { linked, main } = listWorktrees(root);
  const own = canonicalPath(root);
  const findUse = makeUseCheck(processLister);
  for (const worktree of linked.filter((path) => path !== own)) {
    const result = attempt(() => {
      const leftover = clearLeftovers(worktree, findUse);
      const cleared =
        Date.now() - lastUsed(worktree) > UNUSED_MS
          ? clearWorktree(worktree, findUse)
          : { kind: "none" };
      return addLeftover(cleared, leftover);
    });
    if (result.kind !== "none") report(relative(main, worktree), result);
  }
}
