"use client";

import { useQueryClient } from "@tanstack/react-query";
import { use, useMemo, useState } from "react";

import { GoalPurchaseView } from "@/components/goal-purchase";
import { GOAL_PURCHASE_PAGE_COPY } from "@/components/goal-purchase/copy";
import {
  AddDepositDialog,
  depositGoalOptionsOf,
} from "@/components/ledgers/AddDepositDialog";
import { useAuth } from "@/hooks/use-auth";
import { useCreateDeposit } from "@/hooks/use-create-deposit";
import { useDeleteTransaction } from "@/hooks/use-delete-transaction";
import { useFundedSavingsGoal } from "@/hooks/use-funded-savings-goal";
import { invalidateLedgers, useLedgers } from "@/hooks/use-ledgers";
import { useUpdateTransaction } from "@/hooks/use-update-transaction";
import { goalDepositRate } from "@/lib/budgets/goal-deposit-rate";
import { goalFundingEntries } from "@/lib/goal-funding-entries";
import { goalOwnEta } from "@/lib/goal-own-eta";
import { isPurchaseOf } from "@/lib/ledgers/goal-purchase";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import {
  editSavingsGoal,
  type EditSavingsGoalInput,
} from "@/services/goal-edit";
import { closeGoal, reopenGoal } from "@/services/goal-lifecycle";
import { loadGoalOpening } from "@/services/goal-opening";
import { purchaseGoal, type PurchaseGoalInput } from "@/services/goal-purchase";

interface GoalPurchasePageProps {
  params: Promise<{ goalId: string }>;
}

export default function GoalPurchasePage({ params }: GoalPurchasePageProps) {
  const { goalId } = use(params);
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const queryClient = useQueryClient();
  const {
    goal,
    budgetInflows,
    budgets,
    earmarksFrozenThrough,
    history,
    inflows,
    ledgerGoals,
    fundedLedgerId,
    posted,
    postedThrough,
    scheduled,
    isLedgerUnreadable,
    isLoading: goalLoading,
    error: goalError,
  } = useFundedSavingsGoal(uid, goalId);
  const { ledgers, isLoading: ledgersLoading } = useLedgers(uid);
  // Edits and deletes act on the purchases shown, so they go to the ledger
  // those come from, `fundedLedgerId`. Goal actions take the live `goal`,
  // so they follow a moved goal to its new ledger at once, while the page
  // shows its old ledger until the new one loads (`useFundedSavingsGoal`).
  const { mutateAsync: updateTransaction } = useUpdateTransaction(
    uid,
    fundedLedgerId,
  );
  const { mutateAsync: deleteTransaction } = useDeleteTransaction(
    uid,
    fundedLedgerId,
  );
  // A Fund deposit goes to the ledger the page shows, as edits do.
  const { mutateAsync: createDeposit, isPending: isDepositPending } =
    useCreateDeposit(uid, fundedLedgerId);
  const [isFunding, setIsFunding] = useState(false);
  const referenceDate = useMemo(() => new Date(), []);
  // Once shown, the page stays up while a moved goal's new ledger loads, so
  // the edit dialog and any half-typed purchase aren't thrown away.
  const [hasLoaded, setHasLoaded] = useState(false);
  const isLoading = authLoading || goalLoading || ledgersLoading;
  if (!hasLoaded && !isLoading) {
    setHasLoaded(true);
  }

  if ((!hasLoaded && isLoading) || !user) {
    return null;
  }

  if (goalError !== undefined) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <p className="text-center text-destructive">
          {GOAL_PURCHASE_PAGE_COPY.errorMessage}
        </p>
      </div>
    );
  }

  if (!goal) {
    if (goalLoading) return null;
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <p className="text-center text-destructive">
          {GOAL_PURCHASE_PAGE_COPY.goalNotFoundMessage}
        </p>
      </div>
    );
  }

  const budgetLedger = ledgers.find((l) => l.id === fundedLedgerId);

  if (budgetLedger === undefined) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <p className="text-center text-destructive">
          {GOAL_PURCHASE_PAGE_COPY.ledgerNotFoundMessage}
        </p>
      </div>
    );
  }

  const ledgerName = budgetLedger.name;
  // Posted transactions only: a scheduled one counts from its date (#1157).
  const { cashBalance: ledgerCashBalance } = calculateLedgerBalance({
    ledger: budgetLedger,
    transactions: posted,
  });
  const monthlyAllocation = goalDepositRate(
    inflows,
    budgetInflows,
    budgets,
    referenceDate,
  );
  // Fund earmarks a deposit for this goal, so not while a moved goal's new
  // ledger loads (it would go to the old one), nor while a record in the
  // ledger can't be read (the earmark would be refused). If that happens
  // while the dialog is open, it closes and stays closed.
  const canFund = goal.ledgerId === fundedLedgerId && !isLedgerUnreadable;
  if (isFunding && !canFund) {
    setIsFunding(false);
  }
  const siblings = ledgerGoals.filter((g) => g.id !== goal.id);
  const eta = goalOwnEta({
    budgetInflows,
    goal,
    inflows,
    ledgerGoals,
    monthlyAllocation,
    referenceDate,
  });

  // A purchase adds an expense, and moving a goal transfers its funding, so
  // both change ledger balances in the Ledgers list. The list refreshes even
  // after a failure: a purchase whose rollback failed keeps its expense.
  const handlePurchase = async (
    data: PurchaseGoalInput,
    closesGoal: boolean,
  ): Promise<void> => {
    try {
      await purchaseGoal(uid, goal, { ...data, closesGoal });
    } finally {
      void invalidateLedgers(queryClient, uid);
    }
  };
  const handleEditGoal = async (data: EditSavingsGoalInput): Promise<void> => {
    await editSavingsGoal(uid, goal, data);
    if (data.ledgerId !== goal.ledgerId) {
      void invalidateLedgers(queryClient, uid);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <GoalPurchaseView
        budgetInflows={budgetInflows}
        eta={eta}
        fundingEntries={goalFundingEntries(
          goal,
          history[goal.id] ?? [],
          posted,
        )}
        goal={goal}
        inflows={inflows}
        isLedgerUnreadable={isLedgerUnreadable}
        ledgerCashBalance={ledgerCashBalance}
        // The purchase form replays the ledger with the purchase in it, so
        // it says what the purchase does as the balance will settle it.
        ledgerSpend={
          isLedgerUnreadable
            ? undefined
            : { ledger: budgetLedger, posted, postedThrough, scheduled }
        }
        ledgerCashCap={budgetLedger.cashCap}
        ledgerHref={`/ledgers/${budgetLedger.id}`}
        ledgerName={ledgerName}
        ledgers={ledgers.map(({ cashCap, id, name }) => ({
          cashCap,
          id,
          name,
        }))}
        monthlyAllocation={monthlyAllocation}
        purchaseEntries={Object.fromEntries(
          // Every purchase, scheduled ones too.
          [...posted, ...scheduled]
            .filter((tx) => isPurchaseOf(tx, goal.id))
            .map((tx) => [
              tx.id,
              {
                amount: tx.amount,
                date: tx.date,
                description: tx.description,
                notes: tx.notes,
              },
            ]),
        )}
        referenceDate={referenceDate}
        siblingGoals={siblings}
        onClose={() => closeGoal(uid, goal)}
        onDeletePurchase={async (transactionId) => {
          await deleteTransaction({ transactionId });
        }}
        onEditGoal={(_id, data) => handleEditGoal(data)}
        onFund={
          canFund
            ? () => {
                setIsFunding(true);
              }
            : undefined
        }
        onLoadAlreadySaved={(opened) => loadGoalOpening(uid, opened)}
        onEditPurchase={(id, data) => updateTransaction({ id, data })}
        onReopen={() => reopenGoal(uid, goal)}
        onSubmit={handlePurchase}
      />
      <AddDepositDialog
        open={isFunding}
        onOpenChange={setIsFunding}
        onSubmit={async (data) => {
          await createDeposit(data);
        }}
        isSubmitting={isDepositPending}
        ledgerName={ledgerName}
        goals={depositGoalOptionsOf(ledgerGoals)}
        earmarksFrozenThrough={earmarksFrozenThrough}
        initialGoalId={goal.id}
      />
    </div>
  );
}
