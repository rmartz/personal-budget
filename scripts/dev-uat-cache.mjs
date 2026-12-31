/**
 * Clears the `.next` build caches that UAT servers leave behind, for
 * scripts/dev-uat.mjs. Run as a script, it clears the unused ones in this
 * repository's other worktrees (`pnpm dev:uat` starts it in the background).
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

import { spawnSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
} from "node:fs";
import { constants, setPriority } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import {
  describeUse,
  listProcesses,
  ownProcessIds,
} from "./dev-uat-processes.mjs";
import { isAlive, isOurServer, ROOT } from "./dev-uat-state.mjs";

export const UNUSED_DAYS = 3;
const UNUSED_MS = UNUSED_DAYS * 24 * 60 * 60 * 1000;

const LEFTOVER_PATTERN = /^cleared-next-([0-9]+)$/;

const stateDirOf = (worktree) => join(worktree, ".dev-uat");

// undefined if nothing is there. Never follows a symlink.
const lstat = (path) => lstatSync(path, { throwIfNoEntry: false });
const isRealDirectory = (path) => lstat(path)?.isDirectory() === true;
const list = (dir) => (isRealDirectory(dir) ? readdirSync(dir) : []);

// { main, linked }: this repository's root checkout, and its other worktrees
// that are still where git recorded them. `git worktree list` puts the root
// checkout first.
export function listWorktrees(root) {
  // A git hook's GIT_DIR would point the command at another checkout.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
  );
  const { status, stdout } = spawnSync(
    "git",
    ["-C", root, "worktree", "list", "--porcelain", "-z"],
    { encoding: "utf8", env },
  );
  if (status !== 0) throw new Error("git worktree list failed");
  const [main, ...others] = stdout
    .split("\0")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length));
  return { linked: others.filter(isLinkedWorktree), main };
}

// `.git` is a file in a linked worktree and a folder in a root checkout.
function isLinkedWorktree(path) {
  return (
    isRealDirectory(path) &&
    realpathSync(path) === path &&
    lstat(join(path, ".git"))?.isFile() === true
  );
}

// When a cache was last used: the newest modification time among the cache's
// top two levels and the worktree's `dev:uat` records and logs. Next.js writes
// a lock, manifests and a trace there on every start and compile, and the
// server's log grows with each request. The `.next` folder's own time isn't
// enough: it changes only when an entry is added or removed. Access times
// aren't used because backups and searches change them.
export function lastUsed(worktree) {
  const cache = join(worktree, ".next");
  const paths = [
    cache,
    ...[cache, join(cache, "dev"), stateDirOf(worktree)].flatMap((dir) =>
      list(dir).map((entry) => join(dir, entry)),
    ),
  ];
  return Math.max(...paths.map((path) => lstat(path)?.mtimeMs ?? 0));
}

// A record of a server that still runs, or one that can't be read.
function describeRecord(worktree) {
  const dir = stateDirOf(worktree);
  for (const entry of list(dir).filter((name) => name.endsWith(".json"))) {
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
  return (worktree) =>
    describeRecord(worktree) ?? describeUse(worktree, processLister(), ownPids);
}

// Disk space of a folder. Symlinks count as themselves, never their target.
function sizeOf(path) {
  const stats = lstat(path);
  if (stats === undefined) return 0;
  const own = stats.blocks * 512;
  return stats.isDirectory()
    ? readdirSync(path).reduce(
        (total, entry) => total + sizeOf(join(path, entry)),
        own,
      )
    : own;
}

// Deletes a cache that was already moved aside. rmSync removes a symlink
// inside it, not what the symlink points to.
function deleteMoved(path) {
  const bytes = sizeOf(path);
  rmSync(path, { force: true, maxRetries: 3, recursive: true });
  return bytes;
}

// Caches moved aside by a clean-up that was cut off before it deleted them.
function clearLeftovers(worktree, findUse) {
  const leftovers = list(stateDirOf(worktree)).filter((entry) => {
    const pid = LEFTOVER_PATTERN.exec(entry)?.[1];
    return (
      pid !== undefined &&
      isRealDirectory(join(stateDirOf(worktree), entry)) &&
      !isAlive(Number(pid))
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
  if (use !== undefined) return { kind: "kept", reason: use };

  const stateDir = stateDirOf(worktree);
  mkdirSync(stateDir, { recursive: true });
  if (!isRealDirectory(stateDir)) {
    return { kind: "kept", reason: ".dev-uat isn't a real folder" };
  }
  const moved = join(stateDir, `cleared-next-${String(process.pid)}`);
  renameSync(cache, moved);
  const newUse = findUse(worktree);
  if (newUse !== undefined) {
    try {
      renameSync(moved, cache);
    } catch {
      // The new server already made its own cache. A later clean-up deletes
      // this one, once nothing runs here.
    }
    return { kind: "kept", reason: newUse };
  }
  const bytes = deleteMoved(moved);
  try {
    // Only succeeds if it is empty.
    rmdirSync(stateDir);
  } catch {
    // It holds this worktree's records and logs.
  }
  return { bytes, kind: "cleared" };
}

const attempt = (clear) => {
  try {
    return clear();
  } catch (error) {
    return { kind: "kept", reason: `clearing it failed: ${error.message}` };
  }
};

/**
 * Clears one worktree's cache, whatever its age. Never throws. Returns
 * { kind: "cleared", bytes } | { kind: "kept", reason } | { kind: "none" }.
 */
export function clearCache(root, processLister = listProcesses) {
  return attempt(() => {
    const worktree = realpathSync(root);
    if (!listWorktrees(worktree).linked.includes(worktree)) {
      return { kind: "kept", reason: "this isn't a linked worktree" };
    }
    const findUse = makeUseCheck(processLister);
    const leftover = clearLeftovers(worktree, findUse);
    const result = clearWorktree(worktree, findUse);
    if (leftover === 0 || result.kind === "kept") return result;
    return { bytes: leftover + (result.bytes ?? 0), kind: "cleared" };
  });
}

/**
 * Clears the caches in this repository's other worktrees that nothing uses and
 * nothing has used for UNUSED_DAYS. Calls `report(name, result)` for each one
 * that was cleared, or that was old enough but couldn't be.
 */
export function clearUnusedCaches(root, report, processLister = listProcesses) {
  const { linked, main } = listWorktrees(root);
  const own = realpathSync(root);
  const findUse = makeUseCheck(processLister);
  for (const worktree of linked.filter((path) => path !== own)) {
    const result = attempt(() => {
      const leftover = clearLeftovers(worktree, findUse);
      const cleared =
        Date.now() - lastUsed(worktree) > UNUSED_MS
          ? clearWorktree(worktree, findUse)
          : { kind: "none" };
      if (leftover === 0 || cleared.kind === "kept") return cleared;
      return { bytes: leftover + (cleared.bytes ?? 0), kind: "cleared" };
    });
    if (result.kind !== "none") report(relative(main, worktree), result);
  }
}

export function formatSize(bytes) {
  const megabytes = bytes / 1024 ** 2;
  return megabytes < 1024
    ? `${String(Math.ceil(megabytes))} MB`
    : `${(megabytes / 1024).toFixed(1)} GB`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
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
