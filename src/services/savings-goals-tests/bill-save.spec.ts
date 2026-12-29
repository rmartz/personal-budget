import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  push: vi.fn(() => ({ key: "phone" })),
  ref: vi.fn(),
  runTransaction: vi.fn(() => Promise.resolve({ committed: true })),
}));
vi.mock("@/lib/firebase/client", () => ({ getClientApp: vi.fn() }));
vi.mock("@/services/due-bills", () => ({ writeDueBillPayments: vi.fn() }));

import { runTransaction } from "firebase/database";

import { writeDueBillPayments } from "@/services/due-bills";
import { createSavingsGoal } from "@/services/savings-goals";

const budget = {
  name: "Phone",
  purchases: [],
  refills: true as const,
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" as const },
  periodAmount: 60,
};

beforeEach(() => {
  vi.mocked(writeDueBillPayments).mockReset();
  // The transaction runs its update once, on an empty ledger.
  vi.mocked(runTransaction).mockImplementation((_ref, apply) => {
    apply(null);
    return Promise.resolve({ committed: true } as never);
  });
});

describe("createSavingsGoal, for a Bill (#1291)", () => {
  it("writes the new Bill's payments straight away", async () => {
    await createSavingsGoal("uid-1", "ledger-1", {
      ...budget,
      bill: { nextDueOn: "2027-01-01" },
    });
    expect(writeDueBillPayments).toHaveBeenCalledOnce();
  });

  it("asks for nothing for a record that isn't a Bill", async () => {
    await createSavingsGoal("uid-1", "ledger-1", budget);
    expect(writeDueBillPayments).not.toHaveBeenCalled();
  });

  it("keeps the save when writing the payments fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(writeDueBillPayments).mockRejectedValue(new Error("offline"));
    await expect(
      createSavingsGoal("uid-1", "ledger-1", {
        ...budget,
        bill: { nextDueOn: "2027-01-01" },
      }),
    ).resolves.toMatchObject({ id: "phone" });
  });
});
