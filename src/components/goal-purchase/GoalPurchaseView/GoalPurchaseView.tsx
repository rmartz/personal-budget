"use client";

import Link from "next/link";
import { useState } from "react";

import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { ClosedGoalNotice } from "@/components/goal-purchase/ClosedGoalNotice";
import { CloseGoalDialog } from "@/components/goal-purchase/CloseGoalDialog";
import { GOAL_PURCHASE_VIEW_COPY } from "@/components/goal-purchase/copy";
import { GoalFundingHistory } from "@/components/goal-purchase/GoalFundingHistory";
import { GoalOverview } from "@/components/goal-purchase/GoalOverview";
import type { PurchaseFormData } from "@/components/goal-purchase/GoalPurchaseForm";
import { GoalPurchaseForm } from "@/components/goal-purchase/GoalPurchaseForm";
import {
  GoalPurchaseHistory,
  type PurchaseExpense,
} from "@/components/goal-purchase/GoalPurchaseHistory";
import { GoalSiblingProjections } from "@/components/goal-purchase/GoalSiblingProjections";
import { goalsHref } from "@/components/goals/goals-href";
import type { EditTransactionInput } from "@/components/ledger-transactions";
import {
  type EditSavingsGoalData,
  EditSavingsGoalDialog,
  type GoalLedgerOption,
  type LoadAlreadySaved,
} from "@/components/savings-goals";
import { Button } from "@/components/ui/button";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import type { GoalFundingEntry } from "@/lib/goal-funding-entries";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import type { GoalOwnEta } from "@/lib/goal-own-eta";
import { computeGoalProgress } from "@/lib/goal-progress";
import type { SpendLedger } from "@/lib/ledgers/spend-outcome";

export interface GoalPurchaseViewProps {
  /** What the ledger's deposits offered its budgets, by day. */
  budgetInflows: readonly GoalInflow[];
  /** When the goal is expected to be funded (`goalOwnEta`). */
  eta: GoalOwnEta;
  /** The goal's funding, day by day, newest first (`goalFundingEntries`). */
  fundingEntries: GoalFundingEntry[];
  goal: FundedGoal;
  /** What the ledger's deposits offered its goals, by day. */
  inflows: readonly GoalInflow[];
  /**
   * A record in the goal's ledger can't be read, so the goal can't move to
   * another ledger.
   */
  isLedgerUnreadable?: boolean;
  ledgerCashBalance: number;
  /**
   * The ledger a purchase is spent from, to say what it does past the
   * ledger's cash; undefined while it isn't read whole.
   */
  ledgerSpend: SpendLedger | undefined;
  /** The ledger's cash cap: a target above it shows a warning on the bar. */
  ledgerCashCap?: number;
  /** The goal's ledger's page. */
  ledgerHref: string;
  ledgerName: string;
  /** Ledgers the goal can move to, its own included. */
  ledgers: GoalLedgerOption[];
  monthlyAllocation: number;
  /** Each linked expense, keyed by transaction id. */
  purchaseEntries: Partial<Record<string, PurchaseExpense>>;
  referenceDate: Date;
  /** The ledger's other goals, closed ones too. */
  siblingGoals: FundedGoal[];
  onClose: () => Promise<void> | void;
  /** Deletes a purchase's ledger expense, and the purchase with it. */
  onDeletePurchase: (transactionId: string) => Promise<void>;
  onEditGoal: (id: string, data: EditSavingsGoalData) => Promise<void>;
  /**
   * Opens a deposit to the goal's ledger for this goal; leave out for no
   * Fund action.
   */
  onFund?: () => void;
  /** Loads the goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  /** Saves a purchase's ledger expense; the purchase follows it. */
  onEditPurchase: (
    transactionId: string,
    data: EditTransactionInput,
  ) => Promise<void>;
  /** Reopens the goal, keeping all its purchases. */
  onReopen: () => Promise<void> | void;
  /** Records a purchase; `closesGoal` closes the goal on it. */
  onSubmit: (
    data: PurchaseFormData,
    closesGoal: boolean,
  ) => Promise<void> | void;
}

export function GoalPurchaseView({
  budgetInflows,
  eta,
  fundingEntries,
  goal,
  inflows,
  isLedgerUnreadable = false,
  ledgerCashBalance,
  ledgerSpend,
  ledgerCashCap,
  ledgerHref,
  ledgerName,
  ledgers,
  monthlyAllocation,
  purchaseEntries,
  referenceDate,
  siblingGoals,
  onClose,
  onDeletePurchase,
  onEditGoal,
  onFund,
  onLoadAlreadySaved,
  onEditPurchase,
  onReopen,
  onSubmit,
}: GoalPurchaseViewProps) {
  const progress = computeGoalProgress(goal);
  const isOpen = isGoalOpen(goal);
  // Bumped once a purchase is recorded, so the form starts afresh and blank.
  // Keyed on this rather than the goal's purchases, which change before the
  // save is confirmed.
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb
        ancestors={[
          {
            // Back to the tab that lists this goal (#765).
            href: goalsHref(undefined, isOpen ? "open" : "closed"),
            label: GOAL_PURCHASE_VIEW_COPY.breadcrumbParent,
          },
        ]}
        current={goal.name}
      />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{goal.name}</h1>
        <p className="text-sm text-muted-foreground">
          {GOAL_PURCHASE_VIEW_COPY.tagline}
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <Link
              href={ledgerHref}
              className="font-medium text-primary hover:underline"
            >
              {ledgerName}
            </Link>
            {" · "}
            {GOAL_PURCHASE_VIEW_COPY.targetSummary({
              target: currencyFormatter.format(goal.targetAmount),
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            {/* A goal with nothing left to fund would pass the deposit on to
                the other goals. */}
            {isOpen && progress.leftToFund > 0 && onFund !== undefined && (
              <Button onClick={onFund}>
                {GOAL_PURCHASE_VIEW_COPY.fundButton}
              </Button>
            )}
            {isOpen && (
              <EditSavingsGoalDialog
                goal={goal}
                isLedgerUnreadable={isLedgerUnreadable}
                ledgers={ledgers}
                loadAlreadySaved={
                  onLoadAlreadySaved === undefined
                    ? undefined
                    : () => onLoadAlreadySaved(goal)
                }
                showTriggerLabel
                onSave={onEditGoal}
              />
            )}
            {/* Any open goal can be closed by hand, apart from recording a
                purchase with "Record and close goal". */}
            {isOpen && (
              <CloseGoalDialog
                goalName={goal.name}
                owedAmount={progress.owedAmount}
                unspentAmount={progress.fundedAvailable}
                onClose={onClose}
              />
            )}
          </div>
        </div>
      </div>

      <GoalOverview
        eta={eta}
        goal={goal}
        ledgerCashBalance={ledgerCashBalance}
        ledgerCashCap={ledgerCashCap}
      />

      {!isOpen && goal.closedAt !== undefined && (
        <ClosedGoalNotice closedAt={goal.closedAt} onReopen={onReopen} />
      )}

      <GoalPurchaseHistory
        goalName={goal.name}
        isReadOnly={!isOpen}
        purchaseEntries={purchaseEntries}
        purchases={goal.purchases}
        onDeletePurchase={onDeletePurchase}
        onEditPurchase={onEditPurchase}
      />

      {isOpen && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <GoalPurchaseForm
            key={formKey}
            defaultAmount={progress.leftToSpend}
            ledgerSpend={ledgerSpend}
            ledgerName={ledgerName}
            startBlank={formKey > 0}
            onSubmit={async (data, closesGoal) => {
              await onSubmit(data, closesGoal);
              setFormKey((key) => key + 1);
            }}
          />

          <GoalSiblingProjections
            budgetInflows={budgetInflows}
            inflows={inflows}
            monthlyAllocation={monthlyAllocation}
            purchasedGoal={goal}
            referenceDate={referenceDate}
            siblingGoals={siblingGoals}
          />
        </div>
      )}

      <GoalFundingHistory entries={fundingEntries} />
    </div>
  );
}
