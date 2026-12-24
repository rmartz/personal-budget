import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fake,
  fakeAuth,
  fakeDatabase,
} from "../src/server/auth/account-deletion-tests/fake-firebase";
import {
  checkTarget,
  parseArgs,
  planDeletions,
  PRUNE_AFTER_MS,
  run,
} from "./finish-account-deletions.mjs";

const NOW = new Date("2026-12-24T12:00:00.000Z");
const LONG_AGO = new Date(NOW.getTime() - PRUNE_AFTER_MS - 1).toISOString();
const RECENTLY = new Date(NOW.getTime() - 60_000).toISOString();

beforeEach(() => {
  fake.users = new Map([
    ["stuck", { disabled: true, revoked: true }],
    ["active", { disabled: false, revoked: false }],
  ]);
  fake.db = {
    accountDeletions: {
      done: { finishedAt: RECENTLY, startedAt: RECENTLY },
      old: { finishedAt: LONG_AGO, startedAt: LONG_AGO },
      stuck: { startedAt: RECENTLY },
    },
    users: {
      active: { budgetLedgers: { l1: { name: "Rent" } } },
      stuck: { budgetLedgers: { l2: { name: "Food" } } },
    },
  };
  fake.failures = {
    deleteUser: 0,
    remove: 0,
    revokeRefreshTokens: 0,
    updateUser: 0,
  };
});

afterEach(() => {
  vi.restoreAllMocks();
});

function runWith(apply: boolean) {
  const lines: string[] = [];
  return {
    lines,
    result: run({
      apply,
      auth: fakeAuth,
      db: fakeDatabase,
      log: (line) => lines.push(line),
      now: NOW,
    }),
  };
}

describe("parseArgs", () => {
  it("is a dry run unless --apply is given", () => {
    expect(parseArgs(["--project=staging-1"])).toEqual({
      apply: false,
      project: "staging-1",
    });
  });

  it("requires the project to be named", () => {
    expect(() => parseArgs(["--apply"])).toThrow();
  });

  it("refuses an unknown argument", () => {
    expect(() => parseArgs(["--project=p", "--force"])).toThrow();
  });
});

describe("checkTarget", () => {
  const STAGING = {
    FIREBASE_CLIENT_EMAIL: "admin@staging-1.iam.gserviceaccount.com",
    FIREBASE_DATABASE_URL: "https://staging-1-default-rtdb.firebaseio.com",
    FIREBASE_PROJECT_ID: "staging-1",
  };

  it("accepts credentials and a database of the named project", () => {
    expect(() => {
      checkTarget(STAGING, "staging-1");
    }).not.toThrow();
  });

  it("refuses credentials of another project", () => {
    expect(() => {
      checkTarget(STAGING, "prod-1");
    }).toThrow(/FIREBASE_PROJECT_ID/);
  });

  it("refuses a service account of another project", () => {
    expect(() => {
      checkTarget(
        {
          ...STAGING,
          FIREBASE_CLIENT_EMAIL: "admin@prod-1.iam.gserviceaccount.com",
        },
        "staging-1",
      );
    }).toThrow(/FIREBASE_CLIENT_EMAIL/);
  });

  it("refuses a database of another project", () => {
    expect(() => {
      checkTarget(
        {
          ...STAGING,
          FIREBASE_DATABASE_URL: "https://prod-1-default-rtdb.firebaseio.com",
        },
        "staging-1",
      );
    }).toThrow(/FIREBASE_DATABASE_URL/);
  });
});

describe("planDeletions", () => {
  it("finishes unfinished records and prunes ones finished over a day ago", () => {
    expect(planDeletions(fake.db["accountDeletions"], NOW)).toEqual({
      finish: ["stuck"],
      prune: ["old"],
    });
  });

  it("skips a key that couldn't be a uid", () => {
    expect(planDeletions({ "a/b": { startedAt: RECENTLY } }, NOW)).toEqual({
      finish: [],
      prune: [],
    });
  });
});

describe("run", () => {
  it("changes nothing on a dry run", async () => {
    const before = structuredClone(fake.db);
    await runWith(false).result;
    expect({ db: fake.db, users: [...fake.users.keys()] }).toEqual({
      db: before,
      users: ["stuck", "active"],
    });
  });

  it("prints what a dry run would do", async () => {
    const { lines, result } = runWith(false);
    await result;
    expect(lines).toEqual([
      "Would finish the deletion of stuck (data present)",
      "Would prune the finished record of old",
    ]);
  });

  it("finishes a stuck deletion when applied", async () => {
    await runWith(true).result;
    expect({
      record: (fake.db["accountDeletions"] as Record<string, unknown>)["stuck"],
      users: [...fake.users.keys()],
      data: Object.keys(fake.db["users"] as object),
    }).toEqual({
      data: ["active"],
      record: { finishedAt: NOW.toISOString(), startedAt: RECENTLY },
      users: ["active"],
    });
  });

  it("prunes only old finished records when applied", async () => {
    await runWith(true).result;
    expect(Object.keys(fake.db["accountDeletions"] as object).sort()).toEqual([
      "done",
      "stuck",
    ]);
  });

  it("reports a uid that fails and goes on with the rest", async () => {
    fake.failures.deleteUser = 1;
    const { failed } = await runWith(true).result;
    expect({
      failed,
      records: Object.keys(fake.db["accountDeletions"] as object).sort(),
    }).toEqual({ failed: ["stuck"], records: ["done", "stuck"] });
  });

  it("goes on with the rest when reading a finished record's data fails", async () => {
    const ref = fakeDatabase.ref;
    vi.spyOn(fakeDatabase, "ref").mockImplementation((path) =>
      path === "users/old"
        ? {
            ...ref(path),
            orderByKey: () => {
              throw new Error("DB down");
            },
          }
        : ref(path),
    );
    (fake.db["accountDeletions"] as Record<string, unknown>)["older"] = {
      finishedAt: LONG_AGO,
      startedAt: LONG_AGO,
    };
    const { failed, prune } = await runWith(true).result;
    expect({ failed, prune }).toEqual({ failed: ["old"], prune: ["older"] });
  });

  it("can be run again after a failure", async () => {
    fake.failures.deleteUser = 1;
    await runWith(true).result;
    await runWith(true).result;
    expect([...fake.users.keys()]).toEqual(["active"]);
  });

  it("finishes an old record again, instead of pruning it, when its data has come back", async () => {
    (fake.db["users"] as Record<string, unknown>)["old"] = { late: 1 };
    await runWith(true).result;
    expect({
      data: Object.keys(fake.db["users"] as object),
      records: Object.keys(fake.db["accountDeletions"] as object).sort(),
    }).toEqual({ data: ["active"], records: ["done", "old", "stuck"] });
  });
});
