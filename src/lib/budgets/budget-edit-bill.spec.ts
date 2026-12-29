import { describe, expect, it } from "vitest";

import { editLedgerRecordIn } from "@/lib/budgets/budget-edit";
import { budgetLedgerSavingsGoalToFirebase } from "@/lib/firebase/schema/savings-goals";
import { makeGoal } from "@/lib/goal-ledger-funding-tests/fixtures";

const phone = makeGoal({
  id: "phone",
  name: "Phone",
  refills: true,
  createdAt: "2026-12-01",
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
  periodAmount: 60,
  bill: { nextDueOn: "2027-01-01" },
});
delete phone.targetAmount;

const editPhone = (edit: Parameters<typeof editLedgerRecordIn>[3]) =>
  editLedgerRecordIn(
    {
      budgetLedgerSavingsGoals: {
        ledger: { phone: budgetLedgerSavingsGoalToFirebase(phone) },
      },
    },
    "ledger",
    "phone",
    edit,
    "2026-12-28",
    new Date("2026-12-28T12:00:00Z"),
  );

describe("editLedgerRecordIn on a Bill (#1291)", () => {
  it("renames a Bill, which has neither a cap nor a monthly amount", () => {
    expect(
      editPhone({ name: "Mobile" })?.budgetLedgerSavingsGoals?.["ledger"]?.[
        "phone"
      ],
    ).toMatchObject({ name: "Mobile", periodAmount: 60 });
  });

  it("refuses a monthly amount on a record with a cadence", () => {
    expect(editPhone({ monthlyAmount: 50 })).toBeUndefined();
  });
});
