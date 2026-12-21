import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { firebaseToReconciliation } from "@/lib/firebase/schema/reconciliations";
import { shownInputs } from "@/lib/reconciliation/input-fields";
import { createReconciliationAccount } from "@/server/data/reconciliation-accounts";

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
  ref.mockReturnValue({ child: () => ({ push }), update });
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
      "reconciliations/2026-12/updatedAt": "2026-12-20T18:00:00.000Z",
    });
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
      "reconciliations/2026-12/updatedAt": "2026-12-20T18:00:00.000Z",
    });
  });
});
