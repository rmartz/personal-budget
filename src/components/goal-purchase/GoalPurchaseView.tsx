"use client";

import Link from "next/link";

import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import { computeGoalProgress } from "@/lib/goal-progress";

import { CompleteGoalDialog } from "./CompleteGoalDialog";
import { GOAL_PURCHASE_VIEW_COPY } from "./copy";
import type { PurchaseFormData } from "./GoalPurchaseForm";
import { GoalPurchaseForm } from "./GoalPurchaseForm";
import { GoalPurchaseSummary } from "./GoalPurchaseSummary";
import { GoalPurchaseWarning } from "./GoalPurchaseWarning";
import { GoalSiblingProjections } from "./GoalSiblingProjections";

export interface GoalPurchaseViewProps {
  goal: BudgetLedgerSavingsGoal;
  ledgerCashBalance: number;
  ledgerName: string;
  monthlyAllocation: number;
  referenceDate: Date;
  siblingGoals: BudgetLedgerSavingsGoal[];
  onComplete: () => Promise<void> | void;
  onSubmit: (data: PurchaseFormData) => Promise<void> | void;
}

export function GoalPurchaseView({
  goal,
  ledgerCashBalance,
  ledgerName,
  monthlyAllocation,
  referenceDate,
  siblingGoals,
  onComplete,
  onSubmit,
}: GoalPurchaseViewProps) {
  const progress = computeGoalProgress(goal);
  const leftToSpend = Math.max(
    0,
    Math.round((goal.targetAmount - progress.spentAmount) * 100) / 100,
  );
  const hasInsufficientCash = leftToSpend > ledgerCashBalance;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/goals"
          className="mb-1 text-sm text-muted-foreground hover:underline"
        >
          {GOAL_PURCHASE_VIEW_COPY.breadcrumbParent}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          {GOAL_PURCHASE_VIEW_COPY.headerPrefix} · {goal.name}
        </h1>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {GOAL_PURCHASE_VIEW_COPY.headerSummary(
              ledgerName,
              currencyFormatter.format(goal.targetAmount),
            )}
          </p>
          <CompleteGoalDialog goalName={goal.name} onComplete={onComplete} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GoalPurchaseForm
          // Start a fresh form, pre-filled with what is left to spend, after
          // each recorded purchase.
          key={goal.purchases.map((purchase) => purchase.id).join()}
          defaultAmount={leftToSpend}
          ledgerName={ledgerName}
          onSubmit={onSubmit}
        />

        <div className="flex flex-col gap-4">
          <GoalPurchaseSummary progress={progress} purchases={goal.purchases} />
          {hasInsufficientCash && <GoalPurchaseWarning />}
          <GoalSiblingProjections
            monthlyAllocation={monthlyAllocation}
            purchasedGoal={goal}
            referenceDate={referenceDate}
            siblingGoals={siblingGoals}
          />
        </div>
      </div>
    </div>
  );
}
