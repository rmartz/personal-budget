import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/savings-goals", () => ({ createSavingsGoal: vi.fn() }));
vi.mock("@/services/due-bills", () => ({
  writeBillPaymentsAfterSave: vi.fn(),
}));
vi.mock("@/services/user-data-transaction", () => ({
  runUserDataTransaction: vi.fn(),
}));

import type { BillInput } from "@/lib/bills/bill-input";
import { createBill, updateBill } from "@/services/bills";
import { writeBillPaymentsAfterSave } from "@/services/due-bills";
import { createSavingsGoal } from "@/services/savings-goals";
import { runUserDataTransaction } from "@/services/user-data-transaction";

const phone: BillInput = {
  cadence: { anchorOn: "2099-01-01", every: 1, unit: "month" },
  isFixed: true,
  name: "Phone",
  periodAmount: 60,
};

function committed(exists: boolean) {
  vi.mocked(runUserDataTransaction).mockResolvedValue({
    committed: true,
    snapshot: { exists: () => exists },
  } as never);
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("createBill (#1291)", () => {
  it("puts the new Bill first among the open records", async () => {
    await createBill("uid", "ledger", { ...phone, setAside: 0 });
    expect(vi.mocked(createSavingsGoal).mock.calls[0]?.[3]).toEqual({
      position: "first",
    });
  });
});

describe("updateBill (#1291)", () => {
  it("is refused for a Bill that has gone", async () => {
    committed(false);
    await expect(updateBill("uid", "ledger", "phone", phone)).rejects.toThrow(
      "no longer exists",
    );
  });

  it("has the server write the Bill's payments after the edit", async () => {
    committed(true);
    await updateBill("uid", "ledger", "phone", phone);
    expect(writeBillPaymentsAfterSave).toHaveBeenCalledOnce();
  });
});
