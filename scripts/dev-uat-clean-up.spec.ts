import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearOwnCache,
  formatSize,
  startCleanUp,
} from "./dev-uat-clean-up.mjs";
import {
  ageCache,
  cannotListProcesses,
  makeCache,
  makeFile,
  makeRepository,
} from "./dev-uat-fixtures";

// Starting real processes takes seconds on a busy machine.
const SLOW = { timeout: 20_000 };
const WAIT = { interval: 50, timeout: 15_000 };

let repository: ReturnType<typeof makeRepository>;
let worktree: string;

const hasCache = (path: string) => existsSync(join(path, ".next"));

beforeEach(() => {
  vi.spyOn(console, "log").mockReturnValue(undefined);
  repository = makeRepository();
  worktree = repository.makeWorktree("pawnee");
});

afterEach(() => {
  vi.restoreAllMocks();
  repository.remove();
});

describe("clearOwnCache", () => {
  const busy = () => [{ name: "node", paths: [worktree], pid: 4321 }];

  beforeEach(() => {
    makeCache(worktree);
  });

  it("clears the cache", async () => {
    await clearOwnCache(false, { processLister: () => [], root: worktree });
    expect(hasCache(worktree)).toBe(false);
  });

  it("keeps the cache when asked to", async () => {
    await clearOwnCache(true, { processLister: () => [], root: worktree });
    expect(hasCache(worktree)).toBe(true);
  });

  it("waits for a process that is still exiting", async () => {
    const lists = [busy(), busy()];
    const processLister = () => lists.shift() ?? [];
    await clearOwnCache(false, { processLister, root: worktree });
    expect(hasCache(worktree)).toBe(false);
  });

  it("says that it cleared the cache", async () => {
    await clearOwnCache(false, { processLister: () => [], root: worktree });
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining("Cleared this worktree's build cache"),
    );
  });

  it("says what kept the cache", async () => {
    await clearOwnCache(false, {
      processLister: busy,
      root: worktree,
      timeoutMs: 0,
    });
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining("node (PID 4321) is running there"),
    );
  });

  it("gives up on a process that keeps running", async () => {
    await clearOwnCache(false, {
      processLister: busy,
      root: worktree,
      timeoutMs: 300,
    });
    expect(hasCache(worktree)).toBe(true);
  });
});

describe("startCleanUp", () => {
  it("reports that it can't start instead of throwing", () => {
    // Without a .dev-uat folder, it can't write its log.
    startCleanUp(worktree)();
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining("Couldn't clear unused build caches"),
    );
  });

  describe.skipIf(cannotListProcesses)("in the background", SLOW, () => {
    let other: string;

    beforeEach(() => {
      other = repository.makeWorktree("eagleton");
      makeCache(other);
      ageCache(other, 9);
      makeFile(join(worktree, ".dev-uat", "3021.log"));
      startCleanUp(worktree);
    });

    it("clears another worktree's old cache", async () => {
      await vi.waitFor(() => {
        expect(hasCache(other)).toBe(false);
      }, WAIT);
    });

    it("logs what it cleared", async () => {
      const log = join(worktree, ".dev-uat", "clean-up.log");
      await vi.waitFor(() => {
        expect(readFileSync(log, "utf8")).toContain(
          "Cleared the unused build cache of worktree ../eagleton",
        );
      }, WAIT);
    });
  });
});

// Runs a copy of the command in a temporary worktree, which is the only one it
// can then stop a server in.
describe.skipIf(process.platform !== "darwin")(
  "pnpm dev:uat:stop",
  SLOW,
  () => {
    const stop = (...args: string[]) => {
      const scripts = join(worktree, "scripts");
      for (const file of readdirSync(import.meta.dirname)) {
        if (/^dev-uat.*\.mjs$/.test(file)) {
          cpSync(join(import.meta.dirname, file), join(scripts, file));
        }
      }
      spawnSync(process.execPath, [
        join(scripts, "dev-uat.mjs"),
        "stop",
        "3999",
        ...args,
      ]);
    };

    const makeCrashedServer = () => {
      const next = join(worktree, "node_modules/next/dist/bin/next");
      makeFile(
        join(worktree, ".dev-uat", "3999.json"),
        JSON.stringify({
          command: `node ${next} dev -p 3999 -H 127.0.0.1`,
          // Above any PID macOS gives out, so never alive.
          pid: 2 ** 30,
        }),
      );
    };

    beforeEach(() => {
      makeCache(worktree);
    });

    it("clears the cache of a server that crashed", () => {
      makeCrashedServer();
      stop();
      expect(hasCache(worktree)).toBe(false);
    });

    it("keeps it with --keep-cache", () => {
      makeCrashedServer();
      stop("--keep-cache");
      expect(hasCache(worktree)).toBe(true);
    });

    it("clears it on a second stop, once what kept it has ended", () => {
      makeCrashedServer();
      const child = spawn(
        process.execPath,
        ["-e", "setInterval(() => {}, 1000)"],
        {
          cwd: worktree,
          stdio: "ignore",
        },
      );
      try {
        stop();
      } finally {
        child.kill("SIGKILL");
      }
      stop();
      expect(hasCache(worktree)).toBe(false);
    });

    it("keeps it when no server was recorded for the port", () => {
      stop();
      expect(hasCache(worktree)).toBe(true);
    });
  },
);

describe("formatSize", () => {
  it.each([
    [1, "1 MB"],
    [300 * 1024 ** 2, "300 MB"],
    [1.7 * 1024 ** 3, "1.7 GB"],
  ])("writes %d bytes as %s", (bytes, text) => {
    expect(formatSize(bytes)).toBe(text);
  });
});
