import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));
vi.mock("@/server/data/ledger-figures", () => ({
  getMonthLedgerFigures: vi.fn(),
}));

import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeLedgerMonthFigures,
  makeReconciliation,
  toStoredReconciliation,
} from "@/lib/reconciliation/fixtures";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import {
  getReconciliationPosture,
  listInvestmentAccounts,
} from "@/server/data/investments";
import { getInvestmentsSummary } from "@/server/data/investments-summary";
import {
  resetFakeDatabase,
  stored,
} from "@/server/data/investments-tests/fake-database";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";

const DECEMBER = monthBounds("2026-12")!;
const CLOCK = {
  now: new Date("2026-12-15T18:00:00.000Z"),
  postedThrough: "2026-12-15",
};

beforeEach(resetFakeDatabase);

afterEach(() => {
  vi.clearAllMocks();
});

describe("listInvestmentAccounts", () => {
  it("returns an empty list when none are stored", async () => {
    expect(await listInvestmentAccounts("uid-1")).toEqual([]);
  });

  it("converts each stored account", async () => {
    stored["users/uid-1/investmentAccounts"] = {
      bonds: { name: "Bonds", targetPercent: 40 },
    };
    expect(await listInvestmentAccounts("uid-1")).toEqual([
      { id: "bonds", name: "Bonds", targetPercent: 40 },
    ]);
  });
});

describe("getReconciliationPosture", () => {
  it("returns the stored posture", async () => {
    stored["users/uid-1/settings"] = { reconciliationPosture: "conservative" };
    expect(await getReconciliationPosture("uid-1")).toBe(Posture.Conservative);
  });

  it("falls back to Balanced for a non-string value", async () => {
    stored["users/uid-1/settings"] = { reconciliationPosture: 3 };
    expect(await getReconciliationPosture("uid-1")).toBe(Posture.Balanced);
  });

  it("falls back to Balanced when unset", async () => {
    expect(await getReconciliationPosture("uid-1")).toBe(Posture.Balanced);
  });
});

describe("getInvestmentsSummary", () => {
  it("reads the month's ledger figures for the caller", async () => {
    await getInvestmentsSummary("uid-1", "2026-12", DECEMBER, CLOCK);
    expect(vi.mocked(getMonthLedgerFigures).mock.calls).toEqual([
      ["uid-1", DECEMBER, "2026-12-15"],
    ]);
  });

  it("summarizes the ledger figures", async () => {
    vi.mocked(getMonthLedgerFigures).mockResolvedValue({
      billPayments: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
      ledgers: [makeLedgerMonthFigures({ monthlyInvestmentTarget: 275 })],
    });
    const { summary } = await getInvestmentsSummary(
      "uid-1",
      "2026-12",
      DECEMBER,
      CLOCK,
    );
    expect(summary.buysTotal).toBe(275);
  });

  it("returns the stored investment accounts", async () => {
    stored["users/uid-1/investmentAccounts"] = {
      bonds: { name: "Bonds", targetPercent: 40 },
    };
    const { accounts } = await getInvestmentsSummary(
      "uid-1",
      "2026-12",
      DECEMBER,
      CLOCK,
    );
    expect(accounts.map((a) => a.id)).toEqual(["bonds"]);
  });

  it("returns the stored posture alongside the summary", async () => {
    stored["users/uid-1/settings"] = { reconciliationPosture: "aggressive" };
    const { posture } = await getInvestmentsSummary(
      "uid-1",
      "2026-12",
      DECEMBER,
      CLOCK,
    );
    expect(posture).toBe(Posture.Aggressive);
  });

  it("picks the saved holding balances against today's holdings", async () => {
    stored["users/uid-1/investmentAccounts"] = {
      bonds: { name: "Bonds", targetPercent: 40 },
      stocks: { name: "Stocks", targetPercent: 60 },
    };
    const save = (month: string, holdingBalances: Record<string, number>) => {
      stored[`users/uid-1/reconciliations/${month}`] = toStoredReconciliation(
        makeReconciliation({ holdingBalances, month }),
      );
    };
    save("2026-10", { bonds: 40, stocks: 60 });
    save("2026-11", { stocks: 200 });
    save("2027-01", { bonds: 1, stocks: 1 });
    const { holdingSnapshot } = await getInvestmentsSummary(
      "uid-1",
      "2026-12",
      DECEMBER,
      CLOCK,
    );
    expect(holdingSnapshot?.month).toBe("2026-10");
  });
});
