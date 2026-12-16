import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({
  resolveIdentity: vi.fn(),
}));
vi.mock("@/server/data/ledgers", () => ({
  deleteLedger: vi.fn(),
  getLedger: vi.fn(),
  updateLedger: vi.fn(),
}));

import { PATCH } from "@/app/api/ledgers/[id]/route";
import { todayCalendarDay } from "@/lib/dates";
import { CashCapChangeOrderError } from "@/lib/ledgers/cash-cap";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { getLedger, updateLedger } from "@/server/data/ledgers";

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

function makeRequest(body: string): NextRequest {
  return new NextRequest("http://localhost/api/ledgers/savings", {
    body,
    method: "PATCH",
  });
}

const capChange = JSON.stringify({
  cashCap: 500,
  changedOn: todayCalendarDay(),
});

beforeEach(() => {
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(getLedger).mockResolvedValue({
    cashCap: 200,
    id: "savings",
    name: "Savings",
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/ledgers/[id]", () => {
  it("saves a cash cap change with the day it is made", async () => {
    await PATCH(makeRequest(capChange), context("savings"));
    expect(updateLedger).toHaveBeenCalledExactlyOnceWith("uid-1", "savings", {
      cashCap: 500,
      changedOn: todayCalendarDay(),
    });
  });

  it("rejects a cash cap change without the day it is made", async () => {
    const response = await PATCH(
      makeRequest(JSON.stringify({ cashCap: 500 })),
      context("savings"),
    );
    expect(response.status).toBe(400);
  });

  it("returns 400 for a change dated before a recorded change", async () => {
    vi.mocked(updateLedger).mockRejectedValue(
      new CashCapChangeOrderError("2026-03-04", "2026-03-05"),
    );
    const response = await PATCH(makeRequest(capChange), context("savings"));
    expect(response.status).toBe(400);
  });
});
