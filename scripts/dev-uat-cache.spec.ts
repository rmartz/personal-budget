import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  clearCache,
  type ClearResult,
  clearUnusedCaches,
  UNUSED_DAYS,
} from "./dev-uat-cache.mjs";
import {
  ageCache,
  makeCache,
  makeFile,
  makeRepository,
} from "./dev-uat-fixtures";

// Above any PID macOS or Linux gives out, so never alive.
const DEAD_PID = 2 ** 30;

let repository: ReturnType<typeof makeRepository>;

beforeEach(() => {
  repository = makeRepository();
});

afterEach(() => {
  repository.remove();
});

const makeOldCache = (worktree: string) => {
  makeCache(worktree);
  ageCache(worktree, UNUSED_DAYS + 1);
};

const noProcesses = () => [];
const nodeIn = (path: string) => ({ name: "node", paths: [path], pid: 4321 });
const hasCache = (worktree: string) =>
  existsSync(join(worktree, ".next", "dev", "trace"));

const sweep = (root: string, lister: Parameters<typeof clearCache>[1]) => {
  const reported: [string, ClearResult["kind"]][] = [];
  clearUnusedCaches(
    root,
    (name, result) => reported.push([name, result.kind]),
    lister,
  );
  return reported;
};

describe("clearCache", () => {
  it("deletes the worktree's cache", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, noProcesses);
    expect(existsSync(join(worktree, ".next"))).toBe(false);
  });

  it("leaves everything else in the worktree", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    makeFile(join(worktree, "src", ".next", "file"));
    makeFile(join(worktree, ".dev-uat", "3021.log"));
    clearCache(worktree, noProcesses);
    expect(readdirSync(worktree, { recursive: true }).sort()).toEqual([
      ".dev-uat",
      ".dev-uat/3021.log",
      ".git",
      "src",
      "src/.next",
      "src/.next/file",
    ]);
  });

  it("leaves what a symlink inside the cache points to", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    const outside = makeFile(join(repository.base, "outside", "file"));
    symlinkSync(dirname(outside), join(worktree, ".next", "link"));
    clearCache(worktree, noProcesses);
    expect(existsSync(outside)).toBe(true);
  });

  it("reports nothing when there is no cache", () => {
    const worktree = repository.makeWorktree("pawnee");
    expect(clearCache(worktree, noProcesses)).toEqual({ kind: "none" });
  });

  it("never clears the root checkout", () => {
    makeCache(repository.main);
    clearCache(repository.main, noProcesses);
    expect(hasCache(repository.main)).toBe(true);
  });

  it("never clears a folder inside a worktree", () => {
    const folder = join(repository.makeWorktree("pawnee"), "packages");
    makeCache(folder);
    clearCache(folder, noProcesses);
    expect(hasCache(folder)).toBe(true);
  });

  it("keeps a .next that is a symlink", () => {
    const worktree = repository.makeWorktree("pawnee");
    const outside = makeFile(join(repository.base, "outside", "file"));
    symlinkSync(dirname(outside), join(worktree, ".next"));
    clearCache(worktree, noProcesses);
    expect(existsSync(join(worktree, ".next", "file"))).toBe(true);
  });

  it("keeps the cache while a process runs there", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, () => [nodeIn(worktree)]);
    expect(hasCache(worktree)).toBe(true);
  });

  it("says a cache it kept is in use while a process runs there", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    expect(clearCache(worktree, () => [nodeIn(worktree)])).toEqual({
      kind: "in-use",
      reason: "node (PID 4321) is running there",
    });
  });

  it("keeps the cache when the processes can't be listed", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, () => undefined);
    expect(hasCache(worktree)).toBe(true);
  });

  it("keeps the cache when a record can't be read", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    makeFile(join(worktree, ".dev-uat", "3021.json"), "{");
    clearCache(worktree, noProcesses);
    expect(hasCache(worktree)).toBe(true);
  });

  it("keeps the cache of a recorded server that still runs", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    const command = execFileSync("ps", [
      "-o",
      "command=",
      "-p",
      String(process.pid),
    ])
      .toString()
      .trim();
    makeFile(
      join(worktree, ".dev-uat", "3021.json"),
      JSON.stringify({ command, pid: process.pid }),
    );
    clearCache(worktree, noProcesses);
    expect(hasCache(worktree)).toBe(true);
  });

  it("clears the cache of a recorded server that is gone", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    makeFile(
      join(worktree, ".dev-uat", "3021.json"),
      JSON.stringify({ command: "node next dev", pid: DEAD_PID }),
    );
    clearCache(worktree, noProcesses);
    expect(hasCache(worktree)).toBe(false);
  });

  // The lister runs once before the cache is moved aside, and once after.
  const startsMeanwhile = (worktree: string, onStart?: () => void) => {
    let calls = 0;
    return () => {
      calls += 1;
      if (calls === 1) return [];
      onStart?.();
      return [nodeIn(worktree)];
    };
  };

  it("puts the cache back when a server starts while it is being cleared", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, startsMeanwhile(worktree));
    expect(hasCache(worktree)).toBe(true);
  });

  it("puts the cache back when only its moved files are open", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    const moved = `cleared-next-${String(process.pid)}`;
    const openFile = join(repository.gitDirOf("pawnee"), moved, "dev", "lock");
    const lists = [[], [nodeIn(openFile)]];
    clearCache(worktree, () => lists.shift());
    expect(hasCache(worktree)).toBe(true);
  });

  it("leaves the new cache of a server that starts while it is being cleared", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    const newFile = join(worktree, ".next", "new");
    clearCache(
      worktree,
      startsMeanwhile(worktree, () => {
        makeFile(newFile);
      }),
    );
    expect(existsSync(newFile)).toBe(true);
  });

  it("deletes what a clean-up that was cut off left behind", () => {
    const worktree = repository.makeWorktree("pawnee");
    const moved = `cleared-next-${String(DEAD_PID)}`;
    const file = makeFile(join(repository.gitDirOf("pawnee"), moved, "file"));
    clearCache(worktree, noProcesses);
    expect(existsSync(dirname(file))).toBe(false);
  });

  it("leaves a clean-up that is still running alone", () => {
    const worktree = repository.makeWorktree("pawnee");
    const moved = `cleared-next-${String(process.ppid)}`;
    const file = makeFile(join(repository.gitDirOf("pawnee"), moved, "file"));
    clearCache(worktree, noProcesses);
    expect(existsSync(file)).toBe(true);
  });

  it("deletes the moved cache on the next try, once the new server is gone", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    const startServer = () => {
      makeCache(worktree);
    };
    const gitFiles = readdirSync(repository.gitDirOf("pawnee"));
    clearCache(worktree, startsMeanwhile(worktree, startServer));
    clearCache(worktree, noProcesses);
    expect(readdirSync(repository.gitDirOf("pawnee"))).toEqual(gitFiles);
  });

  it("doesn't recreate a worktree removed while it is being cleared", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, () => {
      if (existsSync(worktree)) repository.removeWorktree(worktree);
      return [];
    });
    expect(existsSync(worktree)).toBe(false);
  });

  it("keeps the cache when checking the processes fails", () => {
    const worktree = repository.makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, () => {
      throw new Error("boom");
    });
    expect(hasCache(worktree)).toBe(true);
  });

  it("reports a failure instead of throwing", () => {
    const missing = join(repository.base, "missing");
    expect(clearCache(missing, noProcesses).kind).toBe("kept");
  });
});

describe("clearUnusedCaches", () => {
  it("clears an old cache in another worktree", () => {
    const own = repository.makeWorktree("own");
    const other = repository.makeWorktree("other");
    makeOldCache(other);
    sweep(own, noProcesses);
    expect(existsSync(join(other, ".next"))).toBe(false);
  });

  it("reports what it cleared, by the path from the root checkout", () => {
    const own = repository.makeWorktree("own");
    makeOldCache(repository.makeWorktree("other"));
    expect(sweep(own, noProcesses)).toEqual([["../other", "cleared"]]);
  });

  it("keeps a cache used within the limit", () => {
    const own = repository.makeWorktree("own");
    const other = repository.makeWorktree("other");
    makeCache(other);
    ageCache(other, UNUSED_DAYS - 0.5);
    sweep(own, noProcesses);
    expect(hasCache(other)).toBe(true);
  });

  it("keeps its own worktree's cache", () => {
    const own = repository.makeWorktree("own");
    makeOldCache(own);
    sweep(own, noProcesses);
    expect(hasCache(own)).toBe(true);
  });

  it("keeps the root checkout's cache", () => {
    const own = repository.makeWorktree("own");
    makeOldCache(repository.main);
    sweep(own, noProcesses);
    expect(hasCache(repository.main)).toBe(true);
  });

  it("keeps an old cache while a process runs there", () => {
    const own = repository.makeWorktree("own");
    const other = repository.makeWorktree("other");
    makeOldCache(other);
    sweep(own, () => [nodeIn(join(other, "src"))]);
    expect(hasCache(other)).toBe(true);
  });

  it("keeps an old cache when the processes can't be listed", () => {
    const own = repository.makeWorktree("own");
    const other = repository.makeWorktree("other");
    makeOldCache(other);
    sweep(own, () => undefined);
    expect(hasCache(other)).toBe(true);
  });

  it("clears the next worktree after one fails", () => {
    const own = repository.makeWorktree("own");
    const failing = repository.makeWorktree("failing");
    const other = repository.makeWorktree("other");
    makeOldCache(failing);
    makeOldCache(other);
    let calls = 0;
    sweep(own, () => {
      calls += 1;
      if (calls === 1) throw new Error("boom");
      return [];
    });
    expect([hasCache(failing), hasCache(other)]).toEqual([true, false]);
  });
});
