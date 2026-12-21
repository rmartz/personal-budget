import { describe, expect, it } from "vitest";

import { depositGoalOptionsOf } from "@/components/ledgers/AddDepositDialog";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

function makeGoal(fields: Partial<FundedGoal> & { id: string }): FundedGoal {
  return {
    ledgerId: "ledger",
    name: fields.id,
    targetAmount: 1000,
    priority: 1,
    kind: "multi",
    purchases: [],
    closedPeriods: [],
    fundedAmount: 0,
    owedAmount: 0,
    ...fields,
  };
}

describe("depositGoalOptionsOf", () => {
  it("lists the open goals by priority", () => {
    expect(
      depositGoalOptionsOf([
        makeGoal({ id: "bike", priority: 2 }),
        makeGoal({ id: "italy", priority: 1 }),
      ]).map((option) => option.id),
    ).toEqual(["italy", "bike"]);
  });

  it("leaves out a closed goal", () => {
    expect(
      depositGoalOptionsOf([makeGoal({ id: "sofa", closedAt: "2026-03-01" })]),
    ).toEqual([]);
  });

  it("gives each goal what it still needs", () => {
    expect(
      depositGoalOptionsOf([
        makeGoal({ id: "italy", targetAmount: 3000, fundedAmount: 2900 }),
      ])[0]?.leftToFund,
    ).toBe(100);
  });
});
