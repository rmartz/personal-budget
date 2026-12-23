import { afterEach, describe, expect, it, vi } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import {
  createReconciliationAccount,
  deleteReconciliationAccount,
  getReconciliationAccounts,
  updateReconciliationAccount,
} from "@/services/reconciliation-accounts";

function respondWith(status: number, body: unknown = {}) {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(
      new Response(status === 204 ? null : JSON.stringify(body), { status }),
    );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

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
  const edit = {
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.Reserve,
  };

  it("patches the account through the API", async () => {
    const fetchMock = respondWith(204);
    await updateReconciliationAccount("account-1", edit);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "/api/reconciliation-accounts/account-1",
      {
        body: JSON.stringify(edit),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      },
    );
  });

  it("throws when the request fails", async () => {
    respondWith(500);
    await expect(
      updateReconciliationAccount("account-1", edit),
    ).rejects.toThrow("500");
  });
});

describe("deleteReconciliationAccount", () => {
  it("deletes the account through the API", async () => {
    const fetchMock = respondWith(204);
    await deleteReconciliationAccount("account-1");
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "/api/reconciliation-accounts/account-1",
      { method: "DELETE" },
    );
  });

  it("throws when the request fails", async () => {
    respondWith(500);
    await expect(deleteReconciliationAccount("account-1")).rejects.toThrow(
      "500",
    );
  });
});
