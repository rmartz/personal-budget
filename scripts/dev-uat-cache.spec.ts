import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  clearCache,
  type ClearResult,
  clearUnusedCaches,
  formatSize,
  lastUsed,
  listWorktrees,
  UNUSED_DAYS,
} from "./dev-uat-cache.mjs";

const DAY_MS = 24 * 60 * 60 * 1000;
// Above any PID macOS or Linux gives out, so never alive.
const DEAD_PID = 2 ** 30;

let base: string;
let main: string;

const git = (...args: string[]) =>
  execFileSync("git", ["-C", main, ...args], {
    env: { HOME: base, PATH: process.env["PATH"] },
    stdio: "pipe",
  });

const makeWorktree = (name: string) => {
  const path = join(base, name);
  git("worktree", "add", "-q", "--detach", path);
  return path;
};

const makeFile = (path: string, content = "cache") => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
};

const makeCache = (worktree: string) =>
  makeFile(join(worktree, ".next", "dev", "trace"));

const setAge = (days: number, ...paths: string[]) => {
  const time = new Date(Date.now() - days * DAY_MS);
  for (const path of paths) utimesSync(path, time, time);
};

const ageCache = (worktree: string, days: number) => {
  const cache = join(worktree, ".next");
  setAge(days, join(cache, "dev", "trace"), join(cache, "dev"), cache);
};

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

beforeEach(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), "dev-uat-cache-")));
  main = join(base, "main");
  mkdirSync(main);
  git("init", "-q");
  git(
    ...["-c", "user.name=Ron", "-c", "user.email=ron@example.test"],
    ...["commit", "-q", "--allow-empty", "-m", "Start"],
  );
});

afterEach(() => {
  rmSync(base, { force: true, recursive: true });
});

describe("listWorktrees", () => {
  it("separates the root checkout from the linked worktrees", () => {
    const linked = makeWorktree("pawnee");
    expect(listWorktrees(linked)).toEqual({ linked: [linked], main });
  });

  it("leaves out a worktree whose folder is gone", () => {
    rmSync(makeWorktree("pawnee"), { recursive: true });
    expect(listWorktrees(main).linked).toEqual([]);
  });

  it("leaves out a worktree replaced by a symlink", () => {
    const linked = makeWorktree("pawnee");
    renameSync(linked, join(base, "moved"));
    symlinkSync(join(base, "moved"), linked);
    expect(listWorktrees(main).linked).toEqual([]);
  });
});

describe("clearCache", () => {
  it("deletes the worktree's cache", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, noProcesses);
    expect(existsSync(join(worktree, ".next"))).toBe(false);
  });

  it("reports the space the cache took", () => {
    const worktree = makeWorktree("pawnee");
    makeFile(join(worktree, ".next", "big"), "x".repeat(1_000_000));
    const result = clearCache(worktree, noProcesses);
    expect(result.kind === "cleared" && result.bytes >= 1_000_000).toBe(true);
  });

  it("leaves everything else in the worktree", () => {
    const worktree = makeWorktree("pawnee");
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
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    const outside = makeFile(join(base, "outside", "file"));
    symlinkSync(dirname(outside), join(worktree, ".next", "link"));
    clearCache(worktree, noProcesses);
    expect(existsSync(outside)).toBe(true);
  });

  it("reports nothing when there is no cache", () => {
    const worktree = makeWorktree("pawnee");
    expect(clearCache(worktree, noProcesses)).toEqual({ kind: "none" });
  });

  it("never clears the root checkout", () => {
    makeCache(main);
    clearCache(main, noProcesses);
    expect(hasCache(main)).toBe(true);
  });

  it("never clears a folder inside a worktree", () => {
    const folder = join(makeWorktree("pawnee"), "packages");
    makeCache(folder);
    clearCache(folder, noProcesses);
    expect(hasCache(folder)).toBe(true);
  });

  it("keeps a .next that is a symlink", () => {
    const worktree = makeWorktree("pawnee");
    const outside = makeFile(join(base, "outside", "file"));
    symlinkSync(dirname(outside), join(worktree, ".next"));
    clearCache(worktree, noProcesses);
    expect(existsSync(join(worktree, ".next", "file"))).toBe(true);
  });

  it("keeps the cache when .dev-uat is a symlink", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    symlinkSync(base, join(worktree, ".dev-uat"));
    clearCache(worktree, noProcesses);
    expect(hasCache(worktree)).toBe(true);
  });

  it("keeps the cache while a process runs there", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, () => [nodeIn(worktree)]);
    expect(hasCache(worktree)).toBe(true);
  });

  it("keeps the cache when the processes can't be listed", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, () => undefined);
    expect(hasCache(worktree)).toBe(true);
  });

  it("keeps the cache when a record can't be read", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    makeFile(join(worktree, ".dev-uat", "3021.json"), "{");
    clearCache(worktree, noProcesses);
    expect(hasCache(worktree)).toBe(true);
  });

  it("keeps the cache of a recorded server that still runs", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    const command = execFileSync("ps", [
      ...["-o", "command=", "-p", String(process.pid)],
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
    const worktree = makeWorktree("pawnee");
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
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    clearCache(worktree, startsMeanwhile(worktree));
    expect(hasCache(worktree)).toBe(true);
  });

  it("leaves the new cache of a server that starts while it is being cleared", () => {
    const worktree = makeWorktree("pawnee");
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
    const worktree = makeWorktree("pawnee");
    const moved = `cleared-next-${String(DEAD_PID)}`;
    makeFile(join(worktree, ".dev-uat", moved, "file"));
    clearCache(worktree, noProcesses);
    expect(readdirSync(join(worktree, ".dev-uat"))).toEqual([]);
  });

  it("leaves a clean-up that is still running alone", () => {
    const worktree = makeWorktree("pawnee");
    const moved = `cleared-next-${String(process.ppid)}`;
    const file = makeFile(join(worktree, ".dev-uat", moved, "file"));
    clearCache(worktree, noProcesses);
    expect(existsSync(file)).toBe(true);
  });

  it("reports a failure instead of throwing", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    const result = clearCache(worktree, () => {
      throw new Error("boom");
    });
    expect(result).toEqual({
      kind: "kept",
      reason: "clearing it failed: boom",
    });
  });
});

describe("clearUnusedCaches", () => {
  it("clears an old cache in another worktree", () => {
    const own = makeWorktree("own");
    const other = makeWorktree("other");
    makeOldCache(other);
    sweep(own, noProcesses);
    expect(existsSync(join(other, ".next"))).toBe(false);
  });

  it("reports what it cleared, by the path from the root checkout", () => {
    const own = makeWorktree("own");
    makeOldCache(makeWorktree("other"));
    expect(sweep(own, noProcesses)).toEqual([["../other", "cleared"]]);
  });

  it("keeps a cache used within the limit", () => {
    const own = makeWorktree("own");
    const other = makeWorktree("other");
    makeCache(other);
    ageCache(other, UNUSED_DAYS - 0.5);
    sweep(own, noProcesses);
    expect(hasCache(other)).toBe(true);
  });

  it("keeps its own worktree's cache", () => {
    const own = makeWorktree("own");
    makeOldCache(own);
    sweep(own, noProcesses);
    expect(hasCache(own)).toBe(true);
  });

  it("keeps the root checkout's cache", () => {
    const own = makeWorktree("own");
    makeOldCache(main);
    sweep(own, noProcesses);
    expect(hasCache(main)).toBe(true);
  });

  it("keeps an old cache while a process runs there", () => {
    const own = makeWorktree("own");
    const other = makeWorktree("other");
    makeOldCache(other);
    sweep(own, () => [nodeIn(join(other, "src"))]);
    expect(hasCache(other)).toBe(true);
  });

  it("keeps an old cache when the processes can't be listed", () => {
    const own = makeWorktree("own");
    const other = makeWorktree("other");
    makeOldCache(other);
    sweep(own, () => undefined);
    expect(hasCache(other)).toBe(true);
  });

  it("clears the next worktree after one fails", () => {
    const own = makeWorktree("own");
    const failing = makeWorktree("failing");
    const other = makeWorktree("other");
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

describe("lastUsed", () => {
  const ageOf = (worktree: string) =>
    Math.round((Date.now() - lastUsed(worktree)) / DAY_MS);

  it("is the newest time when a file the server writes is newer than its folder", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    ageCache(worktree, 9);
    setAge(2, join(worktree, ".next", "dev", "trace"));
    expect(ageOf(worktree)).toBe(2);
  });

  it("counts the server's log", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    ageCache(worktree, 9);
    setAge(4, makeFile(join(worktree, ".dev-uat", "3021.log")));
    expect(ageOf(worktree)).toBe(4);
  });

  it("counts a production build", () => {
    const worktree = makeWorktree("pawnee");
    makeCache(worktree);
    const buildId = makeFile(join(worktree, ".next", "BUILD_ID"));
    ageCache(worktree, 9);
    setAge(5, buildId);
    expect(ageOf(worktree)).toBe(5);
  });
});

describe("formatSize", () => {
  it.each([
    [1, "1 MB"],
    [300 * 1024 ** 2, "300 MB"],
    [1.7 * 1024 ** 3, "1.7 GB"],
  ])("writes %d bytes as %s", (bytes, text) => {
    expect(formatSize(bytes)).toBe(text);
  });
});
