import { afterEach, describe, expect, it, vi } from "vitest";

import { getLedgerMonthFigures } from "@/services/ledger-figures";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  vi.clearAllMocks();
});

describe("getLedgerMonthFigures", () => {
  it("requests the month's figures as of the browser's today", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ month: "2026-12", ledgers: [] })),
    );
    await getLedgerMonthFigures("2026-12", "2026-12-22");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/ledger-figures?month=2026-12&postedThrough=2026-12-22",
    );
  });

  it("returns the ledger figures, Bill payments and scheduled deposits", async () => {
    const figures = {
      billPayments: [{ id: "rent_2026-12-15" }],
      enteredEarlier: [
        {
          before: "2026-12-05",
          ledgers: [],
          scheduledDeposits: 500,
          scheduledToInvest: 100,
        },
      ],
      ledgers: [{ ledgerId: "a", monthlyInvestmentTarget: 25 }],
      scheduledDeposits: 600,
      scheduledToInvest: 200,
    };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(figures)));
    expect(await getLedgerMonthFigures("2026-12", "2026-12-22")).toEqual(
      figures,
    );
  });

  it("throws on a failed response", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    await expect(
      getLedgerMonthFigures("2026-12", "2026-12-22"),
    ).rejects.toThrow("500");
  });
});
