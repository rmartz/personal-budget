import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { firebaseToReconciliation } from "@/lib/firebase/schema/reconciliations";
import { shownInputs } from "@/lib/reconciliation/input-fields";
import {
  createReconciliationAccount,
  readEnteredBalance,
} from "@/server/data/reconciliation-accounts";

const get = vi.fn();
const push = vi.fn();
const ref = vi.fn();
const update = vi.fn();

const ACCOUNT = {
  name: "Checking",
  targetFloat: 1500,
  tier: ReconciliationAccountTier.ShortTerm,
};
const NOW = new Date("2026-12-20T18:00:00.000Z");

beforeEach(() => {
  push.mockReturnValue({ key: "acct-new" });
  // No month stored yet, unless a test says otherwise.
  get.mockResolvedValue({ exists: () => false });
  ref.mockReturnValue({ child: () => ({ push }), get, update });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

/** The month's record as the database holds it after the update. */
function storedMonth(month: string): Record<string, unknown> {
  const paths = update.mock.calls[0]?.[0] as Record<string, unknown>;
  const balancePath = `reconciliations/${month}/accountBalances/acct-new`;
  return {
    accountBalances: { "acct-new": paths[balancePath] },
    updatedAt: paths[`reconciliations/${month}/updatedAt`],
  };
}

describe("createReconciliationAccount", () => {
  it("stores the account and its balance for the month in one write", async () => {
    await createReconciliationAccount(
      "uid-1",
      ACCOUNT,
      { amount: 1250.5, month: "2026-12" },
      NOW,
    );
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliationAccounts/acct-new": ACCOUNT,
      "reconciliations/2026-12/accountBalances/acct-new": 1250.5,
      "reconciliations/2026-12/accountBalancesEnteredOn/acct-new": null,
      "reconciliations/2026-12/accountBalancesUpdatedAt/acct-new":
        "2026-12-20T18:00:00.000Z",
      "reconciliations/2026-12/updatedAt": "2026-12-20T18:00:00.000Z",
    });
  });

  it("keeps the month's untimed balances' time before adding one (#1210)", async () => {
    const transaction = vi.fn();
    const child = vi.fn(() => ({ push, transaction }));
    ref.mockReturnValue({ child, get, update });
    get.mockResolvedValue({
      exists: () => true,
      val: () => ({
        accountBalances: { alley: 8000 },
        updatedAt: "2026-12-10T09:00:00.000Z",
      }),
    });
    await createReconciliationAccount(
      "uid-1",
      ACCOUNT,
      { amount: 1250.5, month: "2026-12" },
      NOW,
    );
    expect(child).toHaveBeenCalledWith("accountBalancesUpdatedAt/alley");
  });

  it("stores a balance that /reconcile shows filled in", async () => {
    await createReconciliationAccount(
      "uid-1",
      ACCOUNT,
      { amount: 1250.5, month: "2026-12" },
      NOW,
    );
    const stored = storedMonth("2026-12");
    expect(
      shownInputs(firebaseToReconciliation("2026-12", stored), {})
        .accountBalances,
    ).toEqual({ "acct-new": 1250.5 });
  });

  it("stores the user's own day the balance was entered on (#1291)", async () => {
    await createReconciliationAccount(
      "uid-1",
      ACCOUNT,
      { amount: 5, enteredOn: "2026-12-21", month: "2026-12" },
      NOW,
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        "reconciliations/2026-12/accountBalancesEnteredOn/acct-new":
          "2026-12-21",
      }),
    );
  });

  it("stores a balance of 0", async () => {
    await createReconciliationAccount(
      "uid-1",
      ACCOUNT,
      { amount: 0, month: "2026-12" },
      NOW,
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        "reconciliations/2026-12/accountBalances/acct-new": 0,
      }),
    );
  });

  it("leaves the month alone without a starting balance", async () => {
    await createReconciliationAccount("uid-1", ACCOUNT, undefined, NOW);
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliationAccounts/acct-new": ACCOUNT,
    });
  });

  it("writes under the caller's own data", async () => {
    await createReconciliationAccount("uid-7", ACCOUNT, undefined, NOW);
    expect(ref).toHaveBeenCalledExactlyOnceWith("users/uid-7");
  });

  it("returns the account with its new id", async () => {
    expect(
      await createReconciliationAccount("uid-1", ACCOUNT, undefined, NOW),
    ).toEqual({ id: "acct-new", ...ACCOUNT });
  });

  it("writes nothing when no id could be made", async () => {
    push.mockReturnValue({ key: null });
    await expect(
      createReconciliationAccount("uid-1", ACCOUNT, undefined, NOW),
    ).rejects.toThrow("Failed to generate reconciliation account key");
    expect(update).not.toHaveBeenCalled();
  });

  it("adds the account at the key it is given", async () => {
    await createReconciliationAccount(
      "uid-1",
      ACCOUNT,
      { amount: 5, month: "2026-12" },
      NOW,
      "client-key",
    );
    expect(update).toHaveBeenCalledExactlyOnceWith({
      "reconciliationAccounts/client-key": ACCOUNT,
      "reconciliations/2026-12/accountBalances/client-key": 5,
      "reconciliations/2026-12/accountBalancesEnteredOn/client-key": null,
      "reconciliations/2026-12/accountBalancesUpdatedAt/client-key":
        "2026-12-20T18:00:00.000Z",
      "reconciliations/2026-12/updatedAt": "2026-12-20T18:00:00.000Z",
    });
  });
});

describe("readEnteredBalance", () => {
  function stored(value: unknown) {
    get.mockResolvedValue({ val: () => value });
  }

  it("reads the account's balance for the month", async () => {
    stored(1250.5);
    await readEnteredBalance("uid-1", "2026-12", "acct-a");
    expect(ref).toHaveBeenCalledExactlyOnceWith(
      "users/uid-1/reconciliations/2026-12/accountBalances/acct-a",
    );
  });

  it("returns the entered balance", async () => {
    stored(1250.5);
    expect(await readEnteredBalance("uid-1", "2026-12", "acct-a")).toBe(1250.5);
  });

  it("returns nothing when no balance is entered", async () => {
    stored(null);
    expect(
      await readEnteredBalance("uid-1", "2026-12", "acct-a"),
    ).toBeUndefined();
  });
});
