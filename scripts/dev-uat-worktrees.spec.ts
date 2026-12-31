import { renameSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ageCache,
  DAY_MS,
  makeCache,
  makeFile,
  makeRepository,
  setAge,
} from "./dev-uat-fixtures";
import { lastUsed, listWorktrees, sizeOf } from "./dev-uat-worktrees.mjs";

let repository: ReturnType<typeof makeRepository>;

beforeEach(() => {
  repository = makeRepository();
});

afterEach(() => {
  repository.remove();
});

describe("listWorktrees", () => {
  it("separates the root checkout from the linked worktrees", () => {
    const linked = repository.makeWorktree("pawnee");
    expect(listWorktrees(linked)).toEqual({
      linked: [{ gitDir: repository.gitDirOf("pawnee"), path: linked }],
      main: repository.main,
    });
  });

  it("leaves out a worktree whose folder is gone", () => {
    rmSync(repository.makeWorktree("pawnee"), { recursive: true });
    expect(listWorktrees(repository.main).linked).toEqual([]);
  });

  it("leaves out a worktree replaced by a symlink", () => {
    const linked = repository.makeWorktree("pawnee");
    renameSync(linked, join(repository.base, "moved"));
    symlinkSync(join(repository.base, "moved"), linked);
    expect(listWorktrees(repository.main).linked).toEqual([]);
  });
});

describe("listWorktrees with two repositories", () => {
  it("leaves out another repository's worktree at a path this one had", () => {
    const linked = repository.makeWorktree("pawnee");
    rmSync(linked, { recursive: true });
    const other = makeRepository();
    try {
      other.makeWorktree(linked);
      expect(listWorktrees(repository.main).linked).toEqual([]);
    } finally {
      other.remove();
    }
  });
});

describe("lastUsed", () => {
  const ageOf = (worktree: string) =>
    Math.round((Date.now() - lastUsed(worktree)) / DAY_MS);

  it("is the newest time when a file the server writes is newer than its folder", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    ageCache(worktree, 9);
    setAge(2, join(worktree, ".next", "dev", "trace"));
    expect(ageOf(worktree)).toBe(2);
  });

  it("counts the server's log", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    ageCache(worktree, 9);
    setAge(4, makeFile(join(worktree, ".dev-uat", "3021.log")));
    expect(ageOf(worktree)).toBe(4);
  });

  it("counts a production build", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    const buildId = makeFile(join(worktree, ".next", "BUILD_ID"));
    ageCache(worktree, 9);
    setAge(5, buildId);
    expect(ageOf(worktree)).toBe(5);
  });
});

describe("sizeOf", () => {
  it("adds up the files in every folder", () => {
    const folder = join(repository.base, "folder");
    makeFile(join(folder, "a"), "x".repeat(1_000_000));
    makeFile(join(folder, "deep", "b"), "x".repeat(2_000_000));
    expect(sizeOf(folder)).toBeGreaterThanOrEqual(3_000_000);
  });

  it("doesn't count what a symlink points to", () => {
    const folder = join(repository.base, "folder");
    const big = makeFile(join(repository.base, "big"), "x".repeat(1_000_000));
    makeFile(join(folder, "a"));
    symlinkSync(big, join(folder, "link"));
    expect(sizeOf(folder)).toBeLessThan(1_000_000);
  });
});
