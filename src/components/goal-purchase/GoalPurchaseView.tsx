"use client";

import Link from "next/link";
import { useState } from "react";

import type { EditTransactionInput } from "@/components/ledger-transactions";
import {
  type EditSavingsGoalData,
  EditSavingsGoalDialog,
  type GoalLedgerOption,
} from "@/components/savings-goals";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import { computeGoalProgress } from "@/lib/goal-progress";

import { CompleteGoalDialog } from "./CompleteGoalDialog";
import { GOAL_PURCHASE_VIEW_COPY } from "./copy";
import type { PurchaseFormData } from "./GoalPurchaseForm";
import { GoalPurchaseForm } from "./GoalPurchaseForm";
import { GoalPurchaseHistory } from "./GoalPurchaseHistory";
import type { PurchaseEntry } from "./GoalPurchaseRow";
import { GoalSiblingProjections } from "./GoalSiblingProjections";

export interface GoalPurchaseViewProps {
  goal: BudgetLedgerSavingsGoal;
  ledgerCashBalance: number;
  ledgerName: string;
  /** Ledgers the goal can move to, its own included. */
  ledgers: GoalLedgerOption[];
  monthlyAllocation: number;
  /** Each linked expense's summary and notes, keyed by transaction id. */
  purchaseEntries: Partial<Record<string, PurchaseEntry>>;
  referenceDate: Date;
  siblingGoals: BudgetLedgerSavingsGoal[];
  onComplete: () => Promise<void> | void;
  onEditGoal: (id: string, data: EditSavingsGoalData) => Promise<void>;
  /** Deletes a purchase's ledger expense, and the purchase with it. */
  onDeletePurchase: (transactionId: string) => Promise<void>;
  /** Saves a purchase's ledger expense; the purchase follows it. */
  onEditPurchase: (
    transactionId: string,
    data: EditTransactionInput,
  ) => Promise<void>;
  onSubmit: (data: PurchaseFormData) => Promise<void> | void;
}

export function GoalPurchaseView({
  goal,
  ledgerCashBalance,
  ledgerName,
  ledgers,
  monthlyAllocation,
  purchaseEntries,
  referenceDate,
  siblingGoals,
  onComplete,
  onDeletePurchase,
  onEditGoal,
  onEditPurchase,
  onSubmit,
}: GoalPurchaseViewProps) {
  const progress = computeGoalProgress(goal);
  // Bumped once a purchase is recorded, so the form starts afresh and blank.
  // Keyed on this rather than the goal's purchases, which change before the
  // save is confirmed.
  const [formKey, setFormKey] = useState(0);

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
          <div className="flex flex-wrap gap-2">
            <EditSavingsGoalDialog
              goal={goal}
              ledgers={ledgers}
              showTriggerLabel
              onSave={onEditGoal}
            />
            <CompleteGoalDialog goalName={goal.name} onComplete={onComplete} />
          </div>
        </div>
      </div>

      <GoalPurchaseHistory
        goalName={goal.name}
        ledgerCashBalance={ledgerCashBalance}
        progress={progress}
        purchaseEntries={purchaseEntries}
        purchases={goal.purchases}
        onDeletePurchase={onDeletePurchase}
        onEditPurchase={onEditPurchase}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GoalPurchaseForm
          key={formKey}
          defaultAmount={progress.leftToSpend}
          ledgerCashBalance={ledgerCashBalance}
          ledgerName={ledgerName}
          startBlank={formKey > 0}
          onSubmit={async (data) => {
            await onSubmit(data);
            setFormKey((key) => key + 1);
          }}
        />

        <GoalSiblingProjections
          monthlyAllocation={monthlyAllocation}
          purchasedGoal={goal}
          referenceDate={referenceDate}
          siblingGoals={siblingGoals}
        />
      </div>
    </div>
  );
}
