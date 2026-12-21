import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({
  resolveIdentity: vi.fn(),
}));
vi.mock("@/server/data/close-months", () => ({ closeEndedMonths: vi.fn() }));
vi.mock("@/server/data/existing-record", () => ({
  findExistingRecord: vi.fn(),
}));
vi.mock("@/server/data/reconciliation-accounts", () => ({
  createReconciliationAccount: vi.fn(),
  readEnteredBalance: vi.fn(),
}));
vi.mock("@/server/data/reconciliation-lists", () => ({
  listReconciliationAccounts: vi.fn(),
}));

import { GET, POST } from "@/app/api/reconciliation-accounts/route";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { closeEndedMonths } from "@/server/data/close-months";
import { findExistingRecord } from "@/server/data/existing-record";
import {
  createReconciliationAccount,
  readEnteredBalance,
} from "@/server/data/reconciliation-accounts";
import { listReconciliationAccounts } from "@/server/data/reconciliation-lists";

const ACCOUNTS = [
  {
    id: "acct-a",
    name: "Checking",
    targetFloat: 1500,
    tier: ReconciliationAccountTier.ShortTerm,
  },
];

function makeRequest(): NextRequest {
  return new NextRequest("http://localhost/api/reconciliation-accounts");
}

beforeEach(() => {
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(listReconciliationAccounts).mockResolvedValue(ACCOUNTS);
  vi.mocked(findExistingRecord).mockResolvedValue({ found: false });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/reconciliation-accounts", () => {
  it("returns 401 without an identity", async () => {
    vi.mocked(resolveIdentity).mockResolvedValue(undefined);
    const response = await GET(makeRequest(), undefined);
    expect(response.status).toBe(401);
  });

  it("lists the caller's accounts", async () => {
    await GET(makeRequest(), undefined);
    expect(vi.mocked(listReconciliationAccounts).mock.calls).toEqual([
      ["uid-1"],
    ]);
  });

  it("returns the accounts", async () => {
    const response = await GET(makeRequest(), undefined);
    expect(await response.json()).toEqual({ accounts: ACCOUNTS });
  });
});

describe("POST /api/reconciliation-accounts", () => {
  const { LongTerm, ShortTerm } = ReconciliationAccountTier;
  const account = { name: "Checking", targetFloat: 1500, tier: ShortTerm };
  // November ends at UTC−12 at 12:00 UTC on 1 December.
  const beforeNovemberEnds = new Date("2026-12-01T11:59:00.000Z");
  const afterNovemberEnds = new Date("2026-12-01T12:00:00.000Z");
  const startingBalance = { amount: -20.5, month: "2026-11" };
  const KEY = "-OaBcDeFgHiJkLmNopqr";

  function post(body: unknown) {
    return POST(
      new NextRequest("http://localhost/api/reconciliation-accounts", {
        body: typeof body === "string" ? body : JSON.stringify(body),
        method: "POST",
      }),
      undefined,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: beforeNovemberEnds });
    vi.mocked(createReconciliationAccount).mockResolvedValue({
      id: "acct-new",
      ...account,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 401 without an identity", async () => {
    vi.mocked(resolveIdentity).mockResolvedValue(undefined);
    expect((await post(account)).status).toBe(401);
  });

  it.each([
    ["malformed JSON", "{"],
    ["a blank name", { ...account, name: " " }],
    ["a negative target float", { ...account, targetFloat: -1 }],
    [
      "an investment account",
      { ...account, tier: ReconciliationAccountTier.Investment },
    ],
    [
      "a month that isn't YYYY-MM",
      { ...account, startingBalance: { amount: 5, month: "2026-13" } },
    ],
    ["a created month that isn't YYYY-MM", { ...account, createdMonth: "Dec" }],
    [
      "a starting balance without a month",
      { ...account, startingBalance: { amount: 5 } },
    ],
  ])("rejects %s", async (_name, body) => {
    expect((await post(body)).status).toBe(400);
  });

  it("adds the account with its starting balance", async () => {
    await post({ ...account, startingBalance });
    expect(createReconciliationAccount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      account,
      startingBalance,
      beforeNovemberEnds,
      undefined,
    );
  });

  it("adds an everyday account without a reserve", async () => {
    const everyday = { name: "Checking", tier: ShortTerm };
    expect((await post(everyday)).status).toBe(201);
  });

  it("adds a long-term account without a float or balance", async () => {
    const longTerm = { name: "Money Market", tier: LongTerm };
    await post(longTerm);
    expect(createReconciliationAccount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      longTerm,
      undefined,
      beforeNovemberEnds,
      undefined,
    );
  });

  it("closes the ended months before adding the account", async () => {
    await post(account);
    const [closed] = vi.mocked(closeEndedMonths).mock.invocationCallOrder;
    const [created] = vi.mocked(createReconciliationAccount).mock
      .invocationCallOrder;
    expect(closed).toBeLessThan(created ?? 0);
  });

  it("returns 201 with the new account", async () => {
    const response = await post(account);
    expect([response.status, await response.json()]).toEqual([
      201,
      { account: { id: "acct-new", ...account } },
    ]);
  });

  it("adds the account with the month it was added in", async () => {
    await post({ ...account, createdMonth: "2026-12" });
    expect(createReconciliationAccount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      { ...account, createdMonth: "2026-12" },
      undefined,
      beforeNovemberEnds,
      undefined,
    );
  });

  it("refuses a month later than any timezone's, adding nothing", async () => {
    const response = await post({ ...account, createdMonth: "2027-01" });
    expect([
      response.status,
      vi.mocked(createReconciliationAccount).mock.calls.length,
    ]).toEqual([400, 0]);
  });

  it("refuses a balance for a month that has ended, adding nothing", async () => {
    vi.setSystemTime(afterNovemberEnds);
    const response = await post({ ...account, startingBalance });
    expect(response.status).toBe(409);
    expect(createReconciliationAccount).not.toHaveBeenCalled();
  });

  it("adds a new account at the key it is sent", async () => {
    await post({ ...account, id: KEY });
    expect(vi.mocked(createReconciliationAccount).mock.calls[0]?.[4]).toBe(KEY);
  });

  it("rejects a key that isn't a push key", async () => {
    expect((await post({ ...account, id: "a/b" })).status).toBe(400);
  });

  describe("sent again with its key", () => {
    const stored = { id: KEY, ...account };

    beforeEach(() => {
      vi.mocked(findExistingRecord).mockResolvedValue({
        data: account,
        found: true,
        key: KEY,
      });
      vi.mocked(readEnteredBalance).mockResolvedValue(startingBalance.amount);
    });

    it("answers with the account already at its key", async () => {
      const response = await post({ ...account, id: KEY });
      expect([response.status, await response.json()]).toEqual([
        200,
        { account: stored },
      ]);
    });

    it("answers even once the balance's month has ended", async () => {
      vi.setSystemTime(afterNovemberEnds);
      const response = await post({ ...account, id: KEY, startingBalance });
      expect(response.status).toBe(200);
    });

    it("adds nothing", async () => {
      await post({ ...account, id: KEY, startingBalance });
      expect(createReconciliationAccount).not.toHaveBeenCalled();
    });

    it("compares the balance entered in the starting balance's month", async () => {
      await post({ ...account, id: KEY, startingBalance });
      expect(readEnteredBalance).toHaveBeenCalledExactlyOnceWith(
        "uid-1",
        "2026-11",
        KEY,
      );
    });

    it.each([
      ["a different name", { ...account, name: "Spending" }],
      ["a different type", { ...account, tier: LongTerm }],
      ["a different reserve", { ...account, targetFloat: 2000 }],
      ["no reserve", { name: account.name, tier: account.tier }],
      [
        "a different starting balance",
        { ...account, startingBalance: { amount: 99, month: "2026-11" } },
      ],
    ])("refuses a retry with %s", async (_name, body) => {
      const response = await post({ ...body, id: KEY });
      expect([response.status, await response.json()]).toEqual([
        409,
        { error: "changed" },
      ]);
    });

    it("refuses a key that names an unreadable record", async () => {
      vi.mocked(findExistingRecord).mockResolvedValue({
        data: { name: 42 },
        found: true,
        key: KEY,
      });
      const response = await post({ ...account, id: KEY });
      expect([response.status, await response.json()]).toEqual([
        409,
        { error: "exists" },
      ]);
    });
  });
});
