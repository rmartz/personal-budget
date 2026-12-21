import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  ref: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { getDatabase, ref, remove, update } from "firebase/database";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import {
  createReconciliationAccount,
  deleteReconciliationAccount,
  getReconciliationAccounts,
  updateReconciliationAccount,
} from "@/services/reconciliation-accounts";

const mockDb = { type: "mock-db" };
const mockRef = { type: "mock-ref" };

beforeEach(() => {
  vi.mocked(getDatabase).mockReturnValue(mockDb as never);
  vi.mocked(ref).mockReturnValue(mockRef as never);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("getReconciliationAccounts", () => {
  it("requests the caller's accounts from the API", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ accounts: [] })));
    vi.stubGlobal("fetch", fetchMock);
    await getReconciliationAccounts();
    expect(fetchMock).toHaveBeenCalledWith("/api/reconciliation-accounts");
  });

  it("returns the accounts from the response", async () => {
    const accounts = [
      {
        id: "account-1",
        name: "Pursue Checking",
        targetFloat: 2000,
        tier: ReconciliationAccountTier.ShortTerm,
      },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ accounts }))),
    );
    expect(await getReconciliationAccounts()).toEqual(accounts);
  });

  it("throws when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 401 })),
    );
    await expect(getReconciliationAccounts()).rejects.toThrow("401");
  });
});

describe("createReconciliationAccount", () => {
  const input = {
    createdMonth: "2026-12",
    name: "Savings",
    startingBalance: { amount: 1250, month: "2026-12" },
    targetFloat: 5000,
    tier: ReconciliationAccountTier.Reserve,
  };

  function respondWith(status: number, body: unknown = {}) {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(body), { status }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("posts the account and its starting balance to the API", async () => {
    const fetchMock = respondWith(201);
    await createReconciliationAccount(input);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "/api/reconciliation-accounts",
      {
        body: JSON.stringify(input),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    );
  });

  it("throws MonthClosedError when the balance's month has ended", async () => {
    respondWith(409, { error: "closed" });
    await expect(createReconciliationAccount(input)).rejects.toBeInstanceOf(
      MonthClosedError,
    );
  });

  it("doesn't report a closed month when its key names an unreadable account", async () => {
    respondWith(409, { error: "exists" });
    await expect(createReconciliationAccount(input)).rejects.not.toBeInstanceOf(
      MonthClosedError,
    );
  });

  it("throws when the request fails", async () => {
    respondWith(500);
    await expect(createReconciliationAccount(input)).rejects.toThrow("500");
  });
});

describe("updateReconciliationAccount", () => {
  it("calls update with the partial fields", async () => {
    vi.mocked(update).mockResolvedValue(undefined);
    await updateReconciliationAccount("uid-1", "account-1", {
      targetFloat: 3000,
    });
    expect(update).toHaveBeenCalledWith(mockRef, { targetFloat: 3000 });
  });

  it.each([
    ["stores a target float of 0", 0, 0],
    ["removes a cleared target float", undefined, null],
  ])("%s", async (_name, targetFloat, stored) => {
    vi.mocked(update).mockResolvedValue(undefined);
    await updateReconciliationAccount("uid-1", "account-1", { targetFloat });
    expect(update).toHaveBeenLastCalledWith(mockRef, { targetFloat: stored });
  });

  it("writes a new tier to the existing account", async () => {
    vi.mocked(update).mockResolvedValue(undefined);
    await updateReconciliationAccount("uid-1", "account-1", {
      tier: ReconciliationAccountTier.Reserve,
    });
    expect(update).toHaveBeenCalledWith(mockRef, {
      tier: ReconciliationAccountTier.Reserve,
    });
  });
});

describe("deleteReconciliationAccount", () => {
  it("calls remove on the account ref", async () => {
    vi.mocked(remove).mockResolvedValue(undefined);
    await deleteReconciliationAccount("uid-1", "account-1");
    expect(remove).toHaveBeenCalledWith(mockRef);
  });
});
