import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({
  resolveIdentity: vi.fn(),
}));
vi.mock("@/server/data/existing-record", () => ({
  findExistingRecord: vi.fn(),
}));
vi.mock("@/server/data/ledgers", () => ({
  createLedger: vi.fn(),
  listLedgers: vi.fn(),
}));

import { GET, POST } from "@/app/api/ledgers/route";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { findExistingRecord } from "@/server/data/existing-record";
import { createLedger, listLedgers } from "@/server/data/ledgers";

const KEY = "-OaBcDeFgHiJkLmNopqr";
const rent = { cashCap: undefined, id: KEY, name: "Rent" };

function post(body: unknown) {
  return POST(
    new NextRequest("http://localhost/api/ledgers", {
      body: JSON.stringify(body),
      method: "POST",
    }),
    undefined,
  );
}

beforeEach(() => {
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(findExistingRecord).mockResolvedValue({ found: false });
  vi.mocked(createLedger).mockResolvedValue(rent);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/ledgers", () => {
  it("adds the ledger at the key it is sent", async () => {
    await post({ id: KEY, name: "Rent" });
    expect(createLedger).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      { name: "Rent" },
      KEY,
    );
  });

  it("returns 201 with a new ledger", async () => {
    const response = await post({ id: KEY, name: "Rent" });
    expect([response.status, await response.json()]).toEqual([
      201,
      { ledger: rent },
    ]);
  });

  describe("sent again with its key", () => {
    beforeEach(() => {
      vi.mocked(findExistingRecord).mockResolvedValue({
        data: { name: "Rent" },
        found: true,
        key: KEY,
      });
    });

    it("returns the ledger a first attempt added", async () => {
      const response = await post({ id: KEY, name: "Rent" });
      expect([response.status, await response.json()]).toEqual([
        200,
        { ledger: rent },
      ]);
    });

    it("adds nothing", async () => {
      await post({ id: KEY, name: "Rent" });
      expect(createLedger).not.toHaveBeenCalled();
    });

    it("refuses a retry whose details differ", async () => {
      const response = await post({ id: KEY, name: "Rent and bills" });
      expect([response.status, await response.json()]).toEqual([
        409,
        { error: "changed" },
      ]);
    });

    it("adds nothing for a retry whose details differ", async () => {
      await post({ id: KEY, name: "Rent and bills" });
      expect(createLedger).not.toHaveBeenCalled();
    });
  });

  it("refuses a key that holds a record it can't read", async () => {
    vi.mocked(findExistingRecord).mockResolvedValue({
      data: { name: 42 },
      found: true,
      key: KEY,
    });
    const response = await post({ id: KEY, name: "Rent" });
    expect(response.status).toBe(409);
  });

  it("refuses a key that isn't a push key", async () => {
    const response = await post({ id: "budgetLedgers/other", name: "Rent" });
    expect(response.status).toBe(400);
  });
});

describe("GET /api/ledgers", () => {
  const TODAY = "2026-12-22";

  function get(query: string) {
    return GET(
      new NextRequest(`http://localhost/api/ledgers${query}`),
      undefined,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({
      now: new Date("2026-12-22T18:00:00.000Z"),
      toFake: ["Date"],
    });
    vi.mocked(listLedgers).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lists the ledgers as of the browser's today (#1157)", async () => {
    await get(`?postedThrough=${TODAY}`);
    expect(listLedgers).toHaveBeenCalledExactlyOnceWith("uid-1", TODAY);
  });

  it("cuts a read without the browser's today at the server's", async () => {
    // 05:00 UTC: still 2026-12-21 in UTC−12, though 2026-12-22 in UTC.
    vi.setSystemTime(new Date("2026-12-22T05:00:00.000Z"));
    await get("");
    expect(listLedgers).toHaveBeenCalledExactlyOnceWith("uid-1", "2026-12-21");
  });

  it("moves a day that isn't today anywhere to the nearest that is", async () => {
    await get("?postedThrough=2026-12-25");
    expect(listLedgers).toHaveBeenCalledExactlyOnceWith("uid-1", "2026-12-23");
  });

  it("rejects a malformed day", async () => {
    const response = await get("?postedThrough=2026-12-32");
    expect(response.status).toBe(400);
  });
});
