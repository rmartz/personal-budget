import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  deleteReconciliationAccount,
  updateReconciliationAccount,
} from "@/server/data/reconciliation-account-changes";

const update = vi.fn();
let stored: Record<string, unknown> = {};

beforeEach(() => {
  const child = (path: string) => ({
    get: () =>
      Promise.resolve({
        exists: () => stored[path] !== undefined,
        val: () => stored[path] ?? null,
      }),
  });
  vi.mocked(getAdminDatabase).mockReturnValue({
    ref: (path: string) => ({
      ...child(path.replace(/^users\/uid-1\/?/, "")),
      child,
      update,
    }),
  } as never);
});

afterEach(() => {
  stored = {};
  vi.clearAllMocks();
});

const BILLS = {
  home: {
    gym: { bill: { payingAccountId: "other" }, name: "Gym" },
    rent: { bill: { payingAccountId: "acct" }, name: "Rent" },
  },
};
const CARDS = {
  rewards: {
    name: "Rewards",
    payingAccountId: "acct",
    reserveAccountId: "acct",
  },
  travel: { name: "Travel", reserveAccountId: "acct" },
};

function storeAccount(tier: string) {
  stored = {
    creditCards: CARDS,
    "reconciliationAccounts/acct": { name: "Checking", tier },
    budgetLedgerSavingsGoals: BILLS,
  };
}

function edit(tier: ReconciliationAccountTier) {
  return { name: "Checking", targetFloat: 200, tier };
}

describe("updateReconciliationAccount", () => {
  it("is false for an account that does not exist", async () => {
    expect(
      await updateReconciliationAccount(
        "uid-1",
        "acct",
        edit(ReconciliationAccountTier.ShortTerm),
      ),
    ).toBe(false);
  });

  it("writes the fields and nothing else when the tier stays", async () => {
    storeAccount(ReconciliationAccountTier.ShortTerm);
    await updateReconciliationAccount(
      "uid-1",
      "acct",
      edit(ReconciliationAccountTier.ShortTerm),
    );
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliationAccounts/acct/name": "Checking",
      "reconciliationAccounts/acct/targetFloat": 200,
      "reconciliationAccounts/acct/tier": ReconciliationAccountTier.ShortTerm,
    });
  });

  it("removes a cleared reserve", async () => {
    storeAccount(ReconciliationAccountTier.ShortTerm);
    await updateReconciliationAccount("uid-1", "acct", {
      name: "Checking",
      tier: ReconciliationAccountTier.ShortTerm,
    });
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        "reconciliationAccounts/acct/targetFloat": null,
      }),
    );
  });

  it("clears what it pays when it leaves Everyday", async () => {
    storeAccount(ReconciliationAccountTier.ShortTerm);
    await updateReconciliationAccount(
      "uid-1",
      "acct",
      edit(ReconciliationAccountTier.Reserve),
    );
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "creditCards/rewards/payingAccountId": null,
      "reconciliationAccounts/acct/name": "Checking",
      "reconciliationAccounts/acct/targetFloat": 200,
      "reconciliationAccounts/acct/tier": ReconciliationAccountTier.Reserve,
      "budgetLedgerSavingsGoals/home/rent/bill/payingAccountId": null,
    });
  });

  it("clears the reserves it holds when it leaves Savings", async () => {
    storeAccount(ReconciliationAccountTier.Reserve);
    await updateReconciliationAccount(
      "uid-1",
      "acct",
      edit(ReconciliationAccountTier.LongTerm),
    );
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "creditCards/rewards/reserveAccountId": null,
      "creditCards/travel/reserveAccountId": null,
      "reconciliationAccounts/acct/name": "Checking",
      "reconciliationAccounts/acct/targetFloat": 200,
      "reconciliationAccounts/acct/tier": ReconciliationAccountTier.LongTerm,
    });
  });

  it("clears every role the new tier can't fill when the old tier is unreadable", async () => {
    storeAccount("unknown");
    await updateReconciliationAccount(
      "uid-1",
      "acct",
      edit(ReconciliationAccountTier.ShortTerm),
    );
    expect(Object.keys(update.mock.calls[0]?.[0] as object)).toEqual(
      expect.arrayContaining([
        "creditCards/rewards/reserveAccountId",
        "creditCards/travel/reserveAccountId",
      ]),
    );
  });
});

describe("deleteReconciliationAccount", () => {
  it("removes the account and clears everything that names it in one write", async () => {
    storeAccount(ReconciliationAccountTier.ShortTerm);
    await deleteReconciliationAccount("uid-1", "acct");
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "creditCards/rewards/payingAccountId": null,
      "creditCards/rewards/reserveAccountId": null,
      "creditCards/travel/reserveAccountId": null,
      "reconciliationAccounts/acct": null,
      "budgetLedgerSavingsGoals/home/rent/bill/payingAccountId": null,
    });
  });

  it("clears a reference on a record that is unreadable otherwise", async () => {
    stored = {
      budgetLedgerSavingsGoals: {
        home: { odd: { bill: { payingAccountId: "acct" } } },
      },
    };
    await deleteReconciliationAccount("uid-1", "acct");
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliationAccounts/acct": null,
      "budgetLedgerSavingsGoals/home/odd/bill/payingAccountId": null,
    });
  });

  it("clears the holdings that settle through it", async () => {
    stored = {
      investmentAccounts: {
        bonds: { name: "Bonds", settlementAccountId: "other" },
        stocks: { name: "Stocks", settlementAccountId: "acct" },
      },
    };
    await deleteReconciliationAccount("uid-1", "acct");
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "investmentAccounts/stocks/settlementAccountId": null,
      "reconciliationAccounts/acct": null,
    });
  });
});

describe("updateReconciliationAccount and settlement", () => {
  it("keeps a holding's settlement account when the tier changes", async () => {
    stored = {
      investmentAccounts: { stocks: { settlementAccountId: "acct" } },
      "reconciliationAccounts/acct": { name: "Checking", tier: "short-term" },
    };
    await updateReconciliationAccount(
      "uid-1",
      "acct",
      edit(ReconciliationAccountTier.LongTerm),
    );
    expect(Object.keys(update.mock.calls[0]?.[0] as object)).not.toContain(
      "investmentAccounts/stocks/settlementAccountId",
    );
  });
});

describe("the chosen Primary account (#1212)", () => {
  it("clears it when its account is deleted", async () => {
    stored = { "settings/primaryAccountId": "acct" };
    await deleteReconciliationAccount("uid-1", "acct");
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliationAccounts/acct": null,
      "settings/primaryAccountId": null,
    });
  });

  it("keeps it when another account is deleted", async () => {
    stored = { "settings/primaryAccountId": "other" };
    await deleteReconciliationAccount("uid-1", "acct");
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliationAccounts/acct": null,
    });
  });

  it("clears it when its account leaves Everyday", async () => {
    stored = {
      "reconciliationAccounts/acct": { name: "Checking", tier: "short-term" },
      "settings/primaryAccountId": "acct",
    };
    await updateReconciliationAccount(
      "uid-1",
      "acct",
      edit(ReconciliationAccountTier.Reserve),
    );
    expect(update.mock.calls[0]?.[0]).toHaveProperty(
      ["settings/primaryAccountId"],
      null,
    );
  });

  it("keeps it when its account stays in Everyday", async () => {
    stored = {
      "reconciliationAccounts/acct": { name: "Checking", tier: "short-term" },
      "settings/primaryAccountId": "acct",
    };
    await updateReconciliationAccount(
      "uid-1",
      "acct",
      edit(ReconciliationAccountTier.ShortTerm),
    );
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty([
      "settings/primaryAccountId",
    ]);
  });
});
