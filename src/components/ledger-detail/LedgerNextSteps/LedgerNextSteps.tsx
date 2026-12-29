"use client";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export interface LedgerNextStepsProps {
  /** Leave it out where Bills aren't offered (#1291). */
  onAddBill?: () => void;
  onAddBudget: () => void;
  onAddDeposit: () => void;
  onAddExpense: () => void;
  onAddGoal: () => void;
}

/**
 * An empty ledger's first steps: add money, record spending, or plan with a
 * budget, a Bill or a goal, the same choices its page offers once it has
 * activity.
 */
export function LedgerNextSteps({
  onAddBill,
  onAddBudget,
  onAddDeposit,
  onAddExpense,
  onAddGoal,
}: LedgerNextStepsProps) {
  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          {LEDGER_DETAIL_COPY.nextStepsTitle}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {LEDGER_DETAIL_COPY.nextStepsDescription}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={onAddDeposit}>
          {LEDGER_DETAIL_COPY.nextStepsDepositButton}
        </Button>
        <Button variant="outline" onClick={onAddExpense}>
          {LEDGER_DETAIL_COPY.nextStepsExpenseButton}
        </Button>
        <Button variant="outline" onClick={onAddBudget}>
          {LEDGER_DETAIL_COPY.nextStepsBudgetButton}
        </Button>
        {onAddBill !== undefined && (
          <Button variant="outline" onClick={onAddBill}>
            {LEDGER_DETAIL_COPY.nextStepsBillButton}
          </Button>
        )}
        <Button variant="outline" onClick={onAddGoal}>
          {LEDGER_DETAIL_COPY.nextStepsGoalButton}
        </Button>
      </div>
    </Card>
  );
}
