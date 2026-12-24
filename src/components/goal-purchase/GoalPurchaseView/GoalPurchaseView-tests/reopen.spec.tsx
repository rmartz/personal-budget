import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CLOSED_GOAL_NOTICE_COPY } from "@/components/goal-purchase/copy";
import {
  GoalPurchaseView,
  type GoalPurchaseViewProps,
} from "@/components/goal-purchase/GoalPurchaseView";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

afterEach(cleanup);

const CLOSED: FundedGoal = {
  id: "concert",
  ledgerId: "fun",
  name: "Concert",
  targetAmount: 150,
  fundedAmount: 150,
  owedAmount: 0,
  priority: 1,
  closedAt: "2026-02-20",
  closedByPurchase: "p1",
  closedPeriods: [],
  purchases: [
    { id: "p1", amount: 140, date: "2026-02-20", transactionId: "tx-1" },
  ],
};

function makeProps(
  overrides: Partial<GoalPurchaseViewProps> = {},
): GoalPurchaseViewProps {
  return {
    eta: { kind: "funded" },
    fundingEntries: [],
    goal: CLOSED,
    ledgerCashBalance: 5000,
    ledgerHref: "/ledgers/fun",
    ledgerSpend: makeSpendLedger(5000),
    ledgerName: "Fun",
    ledgers: [{ cashCap: undefined, id: "fun", name: "Fun" }],
    budgetInflows: [],
    inflows: [],
    monthlyAllocation: 100,
    purchaseEntries: {
      "tx-1": { amount: 140, date: "2026-02-20", description: "Front row" },
    },
    referenceDate: new Date(2026, 3, 1),
    siblingGoals: [],
    onClose: vi.fn(),
    onDeletePurchase: vi.fn(),
    onEditGoal: vi.fn(),
    onEditPurchase: vi.fn(),
    onReopen: vi.fn(),
    onSubmit: vi.fn(),
    ...overrides,
  };
}

describe("GoalPurchaseView — reopening a goal closed by its purchase", () => {
  it("reopens without asking first", () => {
    const onReopen = vi.fn();
    render(<GoalPurchaseView {...makeProps({ onReopen })} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: CLOSED_GOAL_NOTICE_COPY.reopenButton,
      }),
    );
    expect(onReopen).toHaveBeenCalledOnce();
  });

  it("says reopening lets it record another purchase", () => {
    render(<GoalPurchaseView {...makeProps()} />);
    expect(screen.getByText(CLOSED_GOAL_NOTICE_COPY.reopenHint)).toBeDefined();
  });
});
