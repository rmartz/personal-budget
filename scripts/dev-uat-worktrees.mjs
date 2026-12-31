/**
 * This repository's worktrees, and the build cache and `dev:uat` files inside
 * them, for the clean-up in scripts/dev-uat-cache.mjs. Everything here only
 * reads.
 */

import { spawnSync } from "node:child_process";
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";

export const stateDirOf = (worktree) => join(worktree, ".dev-uat");

// undefined if nothing is there. Never follows a symlink.
export const lstat = (path) => lstatSync(path, { throwIfNoEntry: false });
export const isRealDirectory = (path) => lstat(path)?.isDirectory() === true;
export const listEntries = (dir) =>
  isRealDirectory(dir) ? readdirSync(dir) : [];

// The path as the file system spells it, which is how lsof reports it. The plain
// realpathSync keeps the letter case it is given, so on macOS, where case is
// ignored, a busy worktree could look idle.
export const canonicalPath = (path) => realpathSync.native(path);

// { main, linked }: this repository's root checkout, and its other worktrees
// that are still where git recorded them, as canonical paths. `git worktree list` puts the root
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
  return {
    linked: others.filter(isLinkedWorktree).map(canonicalPath),
    main: canonicalPath(main),
  };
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
      listEntries(dir).map((entry) => join(dir, entry)),
    ),
  ];
  return Math.max(...paths.map((path) => lstat(path)?.mtimeMs ?? 0));
}

// Disk space of a folder. Symlinks count as themselves, never their target.
export function sizeOf(path) {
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
