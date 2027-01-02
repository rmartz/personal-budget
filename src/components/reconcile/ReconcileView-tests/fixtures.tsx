import { render } from "@testing-library/react";
import { vi } from "vitest";

import {
  ReconcileView,
  type ReconcileViewProps,
} from "@/components/reconcile/ReconcileView";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";

export const incomplete: ReconciliationOutcome = {
  completeness: {
    isComplete: false,
    missingAccountIds: ["a1"],
  },
  estimatedExpenseIds: [],
  holdingsNeeded: false,
  missingCardIds: [],
  missingHoldingIds: [],
  result: undefined,
};

export const complete: ReconciliationOutcome = {
  completeness: {
    isComplete: true,
    missingAccountIds: [],
  },
  estimatedExpenseIds: [],
  holdingsNeeded: false,
  missingCardIds: [],
  missingHoldingIds: [],
  result: {
    cashBalances: { longTerm: 0, reserve: 0, shortTerm: 500 },
    cashGap: 0,
    grossInvestmentTarget: 0,
    holdingAllocations: [],
    investmentMargin: 0,
    ledgerCash: 0,
    recommendedInvestment: 0,
    tierTargets: { longTerm: 0, reserve: 0, shortTerm: 500 },
    tierTransfers: [],
    unallocatedCash: 0,
  },
};

export function renderView(props: Partial<ReconcileViewProps> = {}) {
  return render(
    <ReconcileView
      accountBalances={{}}
      accounts={[
        {
          id: "a1",
          name: "Checking",
          tier: ReconciliationAccountTier.ShortTerm,
        },
      ]}
      balanceDays={{}}
      cardBalances={{}}
      cardPayments={[]}
      cardReserves={[]}
      cards={[]}
      bills={{
        bills: [],
        onAmountChange: vi.fn(),
        onLeave: vi.fn(),
        onPaidChange: vi.fn(),
        onRetry: vi.fn(),
      }}
      fieldSaves={{}}
      onRetrySave={vi.fn()}
      hasUnreadableHolding={false}
      holdingBalances={{}}
      holdings={[]}
      latestMonth="2026-12"
      month="2026-05"
      onAccountBalanceChange={() => undefined}
      onAccountBalanceReenter={() => undefined}
      onCardBalancesChange={() => undefined}
      onHoldingBalanceChange={() => undefined}
      onMonthChange={() => undefined}
      outcome={incomplete}
      posture={Posture.Balanced}
      saveStatus={{ status: "idle" }}
      today="2026-05-20"
      {...props}
    />,
  );
}
