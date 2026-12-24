import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({
  resolveIdentity: vi.fn(),
}));
vi.mock("@/server/data/account-balances", () => ({
  readLatestBalances: vi.fn(),
}));

import { GET } from "@/app/api/account-balances/route";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { readLatestBalances } from "@/server/data/account-balances";

const BALANCES = {
  balances: { a1: { amount: 4257, month: "2026-12" } },
  cardBalances: { c1: { totalBalance: { amount: 810, month: "2026-11" } } },
};

function makeRequest(): NextRequest {
  return new NextRequest("http://localhost/api/account-balances");
}

beforeEach(() => {
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(readLatestBalances).mockResolvedValue(BALANCES);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/account-balances", () => {
  it("returns 401 without an identity", async () => {
    vi.mocked(resolveIdentity).mockResolvedValue(undefined);
    expect((await GET(makeRequest(), undefined)).status).toBe(401);
  });

  it("reads the caller's balances", async () => {
    await GET(makeRequest(), undefined);
    expect(readLatestBalances).toHaveBeenCalledExactlyOnceWith("uid-1");
  });

  it("returns the balances", async () => {
    const response = await GET(makeRequest(), undefined);
    expect(await response.json()).toEqual(BALANCES);
  });
});
