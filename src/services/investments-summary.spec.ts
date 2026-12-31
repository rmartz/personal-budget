import { afterEach, describe, expect, it, vi } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeInvestmentAccount,
  makeInvestmentsSummary,
  makeLedgerMonthFigures,
} from "@/lib/reconciliation/fixtures";
import { getInvestmentsSummary } from "@/services/investments-summary";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  vi.clearAllMocks();
});

const DATA = {
  accounts: [makeInvestmentAccount()],
  holdingSnapshot: {
    holdingBalances: { "acct-stocks": 100 },
    month: "2026-11",
  },
  ledgerFigures: [makeLedgerMonthFigures()],
  posture: Posture.Conservative,
  scheduledDeposits: 600,
  summary: makeInvestmentsSummary(),
};

describe("getInvestmentsSummary", () => {
  it("requests the month's figures as of the browser's today", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ month: "2026-12", ...DATA })),
    );
    await getInvestmentsSummary("2026-12", "2026-12-22");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/investments?month=2026-12&postedThrough=2026-12-22",
    );
  });

  it("returns the figures without the month echo", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ month: "2026-12", ...DATA })),
    );
    expect(await getInvestmentsSummary("2026-12", "2026-12-22")).toEqual(DATA);
  });

  it("throws on a failed response", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    await expect(
      getInvestmentsSummary("2026-12", "2026-12-22"),
    ).rejects.toThrow("500");
  });
});
