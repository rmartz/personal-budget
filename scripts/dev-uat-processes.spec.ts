import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { clearCache } from "./dev-uat-cache.mjs";
import {
  cannotListProcesses,
  makeCache,
  makeRepository,
} from "./dev-uat-fixtures";
import {
  describeUse,
  listProcesses,
  ownProcessIds,
  parseLsof,
} from "./dev-uat-processes.mjs";

// Starting real processes takes seconds on a busy machine.
const SLOW = { timeout: 20_000 };

const WORKTREE = "/repo/worktrees/pawnee";

const makeProcess = (paths: string[], name = "node", pid = 4321) => ({
  name,
  paths,
  pid,
});

const useOf = (process: ReturnType<typeof makeProcess>) =>
  describeUse([WORKTREE], [process], new Set());

describe("parseLsof", () => {
  it("collects each process's name and file paths", () => {
    const output =
      "p12\ncnode\nfcwd\nn/repo\nf22\nn/repo/.next/dev/lock\nf23\nn127.0.0.1:3021\np13\nczsh\nfcwd\nn/\n";
    expect(parseLsof(output)).toEqual([
      { name: "node", paths: ["/repo", "/repo/.next/dev/lock"], pid: 12 },
      { name: "zsh", paths: ["/"], pid: 13 },
    ]);
  });
});

describe("describeUse", () => {
  it.each([WORKTREE, `${WORKTREE}/src`, `${WORKTREE}/.next/dev/lock`])(
    "counts a process with %s open",
    (path) => {
      expect(useOf(makeProcess(["/", path]))).toBe(
        "node (PID 4321) is running there",
      );
    },
  );

  it.each(["/repo", "/repo/worktrees", `${WORKTREE}-2`, "/elsewhere"])(
    "doesn't count a process with only %s open",
    (path) => {
      expect(useOf(makeProcess([path]))).toBeUndefined();
    },
  );

  it.each(["bun", "next-server (v1", "storybook", "Some Editor"])(
    "counts the program %s, which it doesn't know to be harmless",
    (name) => {
      expect(useOf(makeProcess([WORKTREE], name))).toBeDefined();
    },
  );

  it.each(["zsh", "claude"])("doesn't count %s", (name) => {
    expect(useOf(makeProcess([WORKTREE], name))).toBeUndefined();
  });

  it("doesn't count an ignored process", () => {
    const processes = [makeProcess([WORKTREE], "node", 77)];
    expect(describeUse([WORKTREE], processes, new Set([77]))).toBeUndefined();
  });

  it("counts a worktree as in use when the processes are unknown", () => {
    expect(describeUse([WORKTREE], undefined, new Set())).toBeDefined();
  });

  it.each(["/repo/café", "/repo/back\\slash", "/repo/new\nline"])(
    "counts %j as in use, since lsof may write it another way",
    (worktree) => {
      expect(describeUse([worktree], [], new Set())).toBeDefined();
    },
  );
});

describe("ownProcessIds", () => {
  it("includes this process and its parent", () => {
    const own = ownProcessIds();
    expect([own.has(process.pid), own.has(process.ppid)]).toEqual([true, true]);
  });
});

describe.skipIf(cannotListProcesses)("listProcesses", SLOW, () => {
  let dir: string;

  beforeEach(() => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), "dev-uat-processes-")));
  });

  afterEach(() => {
    rmSync(dir, { force: true, recursive: true });
  });

  const useWhileRunning = async (script: string, cwd: string) => {
    const child = spawn(
      process.execPath,
      ["-e", `${script}; console.log("up"); setInterval(() => {}, 1000)`, dir],
      { cwd, stdio: ["ignore", "pipe", "inherit"] },
    );
    try {
      await once(child.stdout, "data");
      return describeUse([dir], listProcesses(), new Set());
    } finally {
      child.kill("SIGKILL");
    }
  };

  it("finds a process by its working folder", async () => {
    expect(await useWhileRunning("", dir)).toContain("is running there");
  });

  it("finds a process started elsewhere by a file it has open", async () => {
    const script =
      'require("node:fs").openSync(process.argv[1] + "/lock", "w")';
    expect(await useWhileRunning(script, tmpdir())).toContain(
      "is running there",
    );
  });
});

// With the real process list, so that its paths and git's must match.
describe.skipIf(cannotListProcesses)(
  "clearing a worktree with a running process",
  SLOW,
  () => {
    let repository: ReturnType<typeof makeRepository>;

    beforeEach(() => {
      repository = makeRepository();
    });

    afterEach(() => {
      repository.remove();
    });

    const hasCache = (worktree: string) => existsSync(join(worktree, ".next"));

    const clearWhileRunning = async (worktree: string) => {
      makeCache(worktree);
      const child = spawn(
        process.execPath,
        ["-e", 'console.log("up"); setInterval(() => {}, 1000)'],
        { cwd: worktree, stdio: ["ignore", "pipe", "inherit"] },
      );
      try {
        await once(child.stdout, "data");
        clearCache(worktree);
      } finally {
        child.kill("SIGKILL");
      }
    };

    it("keeps the cache", async () => {
      const worktree = repository.makeWorktree("pawnee");
      await clearWhileRunning(worktree);
      expect(hasCache(worktree)).toBe(true);
    });

    // Only macOS ignores letter case.
    it.skipIf(process.platform !== "darwin")(
      "keeps the cache when git recorded the path in another letter case",
      async () => {
        mkdirSync(join(repository.base, "Parks"));
        const worktree = repository.makeWorktree("parks/pawnee");
        await clearWhileRunning(worktree);
        expect(hasCache(worktree)).toBe(true);
      },
    );

    it("doesn't keep an idle worktree's cache", () => {
      const worktree = repository.makeWorktree("pawnee");
      makeCache(worktree);
      clearCache(worktree);
      expect(hasCache(worktree)).toBe(false);
    });
  },
);
