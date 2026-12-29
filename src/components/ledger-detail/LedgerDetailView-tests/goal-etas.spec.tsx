import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import {
  baseProps,
  makeSimpleLedger,
} from "@/components/ledger-detail/LedgerDetailView-tests/fixtures";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { monthYearFormatter } from "@/lib/formatters";

afterEach(cleanup);

function makeGoal(id: string): FundedGoal {
  return {
    id,
    ledgerId: "ledger-1",
    name: id,
    targetAmount: 1000,
    fundedAmount: 100,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
  };
}

const MARCH = new Date(2027, 2, 1);

describe("LedgerDetailView — goal ETAs (#1067)", () => {
  it("shows each goal's ETA on its row in Budgets & Goals", () => {
    const { container } = render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        savingsGoals={[makeGoal("trip")]}
        goalEtas={new Map([["trip", { kind: "eta", date: MARCH }]])}
      />,
    );
    expect(
      container.querySelector("[data-goal-narrow-details] [data-goal-eta]")
        ?.textContent,
    ).toContain(monthYearFormatter.format(MARCH));
  });
});
