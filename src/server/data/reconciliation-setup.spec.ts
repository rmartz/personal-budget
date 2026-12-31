import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { getReconciliationSetup } from "@/server/data/reconciliation-setup";

let stored: Record<string, unknown> = {};

beforeEach(() => {
  stored = {};
  const makeRef = (path: string) => ({
    child: (segment: string) => makeRef(`${path}/${segment}`),
    get: () => {
      const value = stored[path];
      return Promise.resolve({
        exists: () => value !== undefined,
        val: () => value ?? null,
      });
    },
  });
  vi.mocked(getAdminDatabase).mockReturnValue({
    ref: (path: string) => makeRef(path),
  } as never);
});

describe("getReconciliationSetup", () => {
  it("returns empty lists when nothing is stored", async () => {
    expect(await getReconciliationSetup("uid-1")).toEqual({
      accounts: [],
      cards: [],
    });
  });

  it("returns the stored cash accounts", async () => {
    stored["users/uid-1/reconciliationAccounts"] = {
      checking: { name: "Checking", targetFloat: 1000, tier: "short-term" },
    };
    const { accounts } = await getReconciliationSetup("uid-1");
    expect(accounts).toMatchObject([{ id: "checking", targetFloat: 1000 }]);
  });

  it("returns the stored cards", async () => {
    stored["users/uid-1/creditCards"] = { rewards: { name: "Rewards Card" } };
    const { cards } = await getReconciliationSetup("uid-1");
    expect(cards).toMatchObject([{ id: "rewards", name: "Rewards Card" }]);
  });
});
