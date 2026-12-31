import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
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

    // The log line comes last, so nothing is left running after it.
    const waitForLog = async () => {
      const log = join(worktree, ".dev-uat", "clean-up.log");
      await vi.waitFor(() => {
        expect(readFileSync(log, "utf8")).toContain(
          "Cleared the unused build cache of worktree ../eagleton",
        );
      }, WAIT);
    };

    it("clears another worktree's old cache", async () => {
      await waitForLog();
      expect(hasCache(other)).toBe(false);
    });
  });
});

// Runs a copy of the command in a temporary worktree, which is the only one it
// can then stop a server in.
describe.skipIf(process.platform !== "darwin")(
  "pnpm dev:uat:stop",
  SLOW,
  () => {
    const PORT = "3999";

    const copyCommand = () => {
      const scripts = join(worktree, "scripts");
      for (const file of readdirSync(import.meta.dirname)) {
        if (/^dev-uat.*\.mjs$/.test(file)) {
          cpSync(join(import.meta.dirname, file), join(scripts, file));
        }
      }
      return join(scripts, "dev-uat.mjs");
    };

    const stop = (...args: string[]) => {
      spawnSync(process.execPath, [copyCommand(), "stop", PORT, ...args]);
    };

    const startBusyProcess = () =>
      spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
        cwd: worktree,
        stdio: "ignore",
      });

    const recordPath = () => join(worktree, ".dev-uat", `${PORT}.json`);

    const makeCrashedServer = (startedAt = "2015-02-24") => {
      const next = join(worktree, "node_modules/next/dist/bin/next");
      const command = `node ${next} dev -p ${PORT} -H 127.0.0.1`;
      // Above any PID macOS or Linux gives out, so never alive.
      const record = { command, pid: 2 ** 30, startedAt };
      makeFile(recordPath(), JSON.stringify(record));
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
      const busy = startBusyProcess();
      try {
        stop();
      } finally {
        busy.kill("SIGKILL");
      }
      const keptAtFirst = hasCache(worktree);
      stop();
      expect([keptAtFirst, hasCache(worktree)]).toEqual([true, false]);
    });

    it("leaves the record of a server that starts while it is clearing", async () => {
      makeCrashedServer("2009-04-09");
      const busy = startBusyProcess();
      const command = spawn(process.execPath, [copyCommand(), "stop", PORT]);
      try {
        // It has read the old record, and waits for the busy process.
        await once(command.stdout, "data");
        makeCrashedServer("2015-02-24");
      } finally {
        busy.kill("SIGKILL");
      }
      await once(command, "exit");
      expect(readFileSync(recordPath(), "utf8")).toContain("2015-02-24");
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
