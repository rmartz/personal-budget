import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({
  resolveIdentity: vi.fn(),
}));
vi.mock("@/server/data/ledger-figures", () => ({
  getMonthLedgerFigures: vi.fn(),
}));

import { GET } from "@/app/api/ledger-figures/route";
import {
  makeBillPayment,
  makeLedgerMonthFigures,
} from "@/lib/reconciliation/fixtures";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";

function makeRequest(query: string): NextRequest {
  return new NextRequest(`http://localhost/api/ledger-figures${query}`);
}

// The browser's today, sent with every read (#1157).
const TODAY = "2026-12-22";

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date("2026-12-22T18:00:00.000Z"),
    toFake: ["Date"],
  });
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(getMonthLedgerFigures).mockResolvedValue({
    billPayments: [],
    ledgers: [],
    nearbyBillPayments: [],
    scheduledCash: {},
    scheduledDeposits: 0,
    scheduledToInvest: 0,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("GET /api/ledger-figures", () => {
  it("rejects a missing month", async () => {
    const response = await GET(makeRequest(""), undefined);
    expect(response.status).toBe(400);
  });

  it("rejects a malformed month", async () => {
    const response = await GET(makeRequest("?month=2026-13"), undefined);
    expect(response.status).toBe(400);
  });

  it("returns 401 without an identity", async () => {
    vi.mocked(resolveIdentity).mockResolvedValue(undefined);
    const response = await GET(
      makeRequest(`?month=2026-12&postedThrough=${TODAY}`),
      undefined,
    );
    expect(response.status).toBe(401);
  });

  it("queries the caller's figures for the month's first days", async () => {
    await GET(makeRequest(`?month=2026-12&postedThrough=${TODAY}`), undefined);
    expect(vi.mocked(getMonthLedgerFigures).mock.calls).toEqual([
      [
        "uid-1",
        {
          start: "2026-12-01",
          end: "2027-01-01",
        },
        TODAY,
      ],
    ]);
  });

  it("returns the month, its ledger figures and the Bill payments", async () => {
    const figures = {
      billPayments: [makeBillPayment()],
      ledgers: [makeLedgerMonthFigures()],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 600,
      scheduledToInvest: 200,
    };
    vi.mocked(getMonthLedgerFigures).mockResolvedValue(figures);
    const response = await GET(
      makeRequest(`?month=2026-12&postedThrough=${TODAY}`),
      undefined,
    );
    expect(await response.json()).toEqual({
      month: "2026-12",
      ...figures,
    });
  });
});
