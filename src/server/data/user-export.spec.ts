import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get, ref } = vi.hoisted(() => {
  const get = vi.fn();
  const ref = vi.fn(() => ({ get }));
  return { get, ref };
});

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: () => ({ ref }),
}));

import { exportUserData, userRootPath } from "@/server/data/user-export";

const NOW = new Date("2026-12-16T18:00:00.000Z");

beforeEach(() => {
  get.mockResolvedValue({ val: () => null });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("userRootPath", () => {
  it("addresses the user's own tree", () => {
    expect(userRootPath("uid-1")).toBe("users/uid-1");
  });

  it("refuses an empty uid, which would address every user", () => {
    expect(() => userRootPath("")).toThrow();
  });

  it.each(["a/b", "a.b", "a#b", "a$b", "a[b", "a]b"])(
    "refuses a uid with a path or key character: %s",
    (uid) => {
      expect(() => userRootPath(uid)).toThrow();
    },
  );
});

describe("exportUserData", () => {
  it("reads only the caller's tree", async () => {
    await exportUserData("uid-1", NOW);
    expect(ref.mock.calls).toEqual([["users/uid-1"]]);
  });

  it("keeps stored data exactly as stored, including records no schema reads", async () => {
    const stored = {
      budgetLedgers: { "ledger-1": { name: "Groceries", unknownField: 7 } },
      futureCollection: { anything: ["kept", { as: "is" }] },
    };
    get.mockResolvedValue({ val: () => stored });
    const exported = await exportUserData("uid-1", NOW);
    expect(exported.data).toEqual(stored);
  });

  it("exports an empty tree for a user with no data", async () => {
    const exported = await exportUserData("uid-1", NOW);
    expect(exported.data).toEqual({});
  });

  it("stamps the format, version and export time", async () => {
    const { format, version, exportedAt } = await exportUserData("uid-1", NOW);
    expect({ format, version, exportedAt }).toEqual({
      format: "personal-budget-export",
      version: 1,
      exportedAt: "2026-12-16T18:00:00.000Z",
    });
  });
});
