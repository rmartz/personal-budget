/**
 * A temporary git repository with worktrees and build caches, for the
 * `dev:uat` clean-up specs.
 */

import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { listProcesses } from "./dev-uat-processes.mjs";

// macOS always has lsof, so there a failure must show. A Linux machine may not.
export const cannotListProcesses =
  process.platform !== "darwin" && listProcesses() === undefined;

export const DAY_MS = 24 * 60 * 60 * 1000;

const git = (home: string, dir: string, ...args: string[]) => {
  // `env -i` drops a git hook's GIT_DIR, which would redirect the command.
  const env = ["-i", `HOME=${home}`, `PATH=${process.env["PATH"] ?? ""}`];
  execFileSync("env", [...env, "git", "-C", dir, ...args], { stdio: "pipe" });
};

export function makeRepository() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "dev-uat-")));
  const main = join(base, "main");
  mkdirSync(main);
  git(base, main, "init", "-q");
  git(base, main, "config", "user.name", "Ron");
  git(base, main, "config", "user.email", "ron@example.test");
  git(base, main, "commit", "-q", "--allow-empty", "-m", "Start");
  return {
    base,
    main,
    makeWorktree: (name: string) => {
      const path = resolve(base, name);
      git(base, main, "worktree", "add", "-q", "--detach", path);
      return path;
    },
    // Where git keeps a worktree's own files.
    gitDirOf: (name: string) => join(main, ".git", "worktrees", name),
    removeWorktree: (path: string) => {
      git(base, main, "worktree", "remove", "--force", path);
    },
    remove: () => {
      rmSync(base, { force: true, maxRetries: 5, recursive: true });
    },
  };
}

export const makeFile = (path: string, content = "cache") => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
};

export const makeCache = (worktree: string) =>
  makeFile(join(worktree, ".next", "dev", "trace"));

export const setAge = (days: number, ...paths: string[]) => {
  const time = new Date(Date.now() - days * DAY_MS);
  for (const path of paths) utimesSync(path, time, time);
};

export const ageCache = (worktree: string, days: number) => {
  const cache = join(worktree, ".next");
  setAge(days, join(cache, "dev", "trace"), join(cache, "dev"), cache);
};
