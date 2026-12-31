/**
 * This repository's worktrees, and the build cache and `dev:uat` files inside
 * them, for the clean-up in scripts/dev-uat-cache.mjs. Everything here only
 * reads.
 */

import { spawnSync } from "node:child_process";
import { lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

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

function runGit(root, ...args) {
  // A git hook's GIT_DIR would point the command at another checkout.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
  );
  const { status, stdout } = spawnSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    env,
  });
  if (status !== 0) throw new Error(`git ${args[0]} failed`);
  return stdout;
}

// { main, linked }: this repository's root checkout, and its other worktrees
// that are still where git recorded them, each as { gitDir, path }. `gitDir` is
// the folder in the root checkout's `.git` where git keeps that worktree's own
// files. `git worktree list` puts the root checkout first.
export function listWorktrees(root) {
  const [main, ...others] = runGit(
    root,
    ...["worktree", "list", "--porcelain", "-z"],
  )
    .split("\0")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length));
  const commonDir = canonicalPath(
    runGit(
      root,
      ...["rev-parse", "--path-format=absolute", "--git-common-dir"],
    ).trimEnd(),
  );
  const linked = others.flatMap((path) => {
    const gitDir = findGitDir(path, join(commonDir, "worktrees"));
    return gitDir === undefined ? [] : [{ gitDir, path: canonicalPath(path) }];
  });
  return { linked, main: canonicalPath(main) };
}

// undefined unless `path` is a linked worktree whose folder is in `gitDirs`. Git
// lists a worktree until it is pruned, even once another repository's worktree
// has taken its place. `.git` is a file in a linked worktree, and a folder in a
// root checkout.
function findGitDir(path, gitDirs) {
  const dotGit = join(path, ".git");
  if (
    !isRealDirectory(path) ||
    realpathSync(path) !== path ||
    lstat(dotGit)?.isFile() !== true
  ) {
    return undefined;
  }
  const target = /^gitdir: (.+)$/m.exec(readFileSync(dotGit, "utf8"))?.[1];
  const gitDir = target && resolve(path, target);
  if (!gitDir || !isRealDirectory(gitDir)) return undefined;
  const real = canonicalPath(gitDir);
  return dirname(real) === gitDirs ? real : undefined;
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
