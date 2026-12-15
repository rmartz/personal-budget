"use client";

import { useRouter } from "next/navigation";
import { use, useMemo, useState } from "react";

import { GoalPurchaseView } from "@/components/goal-purchase";
import { GOAL_PURCHASE_PAGE_COPY } from "@/components/goal-purchase/copy";
import type { PurchaseFormData } from "@/components/goal-purchase/GoalPurchaseForm";
import type { EditSavingsGoalData } from "@/components/savings-goals";
import { useAuth } from "@/hooks/use-auth";
import { useDeleteTransaction } from "@/hooks/use-delete-transaction";
import { useLedgers } from "@/hooks/use-ledgers";
import { useSavingsGoal } from "@/hooks/use-savings-goal";
import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { useTransactions } from "@/hooks/use-transactions";
import { useUpdateTransaction } from "@/hooks/use-update-transaction";
import { computeMonthlyDepositRate } from "@/lib/goal-funding";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { completeGoal, purchaseGoal } from "@/services/goal-purchase";
import { editSavingsGoal } from "@/services/savings-goals";

interface GoalPurchasePageProps {
  params: Promise<{ goalId: string }>;
}

export default function GoalPurchasePage({ params }: GoalPurchasePageProps) {
  const { goalId } = use(params);
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const {
    goal,
    isLoading: goalLoading,
    error: goalError,
  } = useSavingsGoal(uid, goalId);
  const { ledgers, isLoading: ledgersLoading } = useLedgers(uid);
  const ledgerId = goal?.ledgerId ?? "";
  const { savingsGoals: siblingGoals } = useSavingsGoals(uid, ledgerId);
  const { transactions, isLoading: transactionsLoading } = useTransactions(
    uid,
    ledgerId,
  );
  const { mutateAsync: updateTransaction } = useUpdateTransaction(
    uid,
    ledgerId,
  );
  const { mutateAsync: deleteTransaction } = useDeleteTransaction(
    uid,
    ledgerId,
  );
  const referenceDate = useMemo(() => new Date(), []);
  // Once shown, the page stays up while a moved goal's new ledger loads, so
  // the edit dialog and any half-typed purchase aren't thrown away.
  const [hasLoaded, setHasLoaded] = useState(false);
  const isLoading =
    authLoading || goalLoading || ledgersLoading || transactionsLoading;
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
    return null;
  }

  const budgetLedger = ledgers.find((l) => l.id === goal.ledgerId);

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
  const { cashBalance: ledgerCashBalance } = calculateLedgerBalance({
    cashCap: budgetLedger.cashCap,
    transactions,
  });
  const monthlyAllocation = computeMonthlyDepositRate(
    transactions,
    referenceDate,
    budgetLedger.cashCap,
  );
  const siblings = siblingGoals.filter((g) => g.id !== goal.id);

  async function handleSubmit(data: PurchaseFormData) {
    if (!goal) return;
    await purchaseGoal(uid, goal, data);
    if (data.isFinalPurchase) router.push("/goals");
  }

  async function handleEditGoal(_id: string, data: EditSavingsGoalData) {
    if (!goal) return;
    await editSavingsGoal(uid, goal, data);
  }

  async function handleComplete() {
    if (!goal) return;
    await completeGoal(uid, goal);
    router.push("/goals");
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <GoalPurchaseView
        goal={goal}
        ledgerCashBalance={ledgerCashBalance}
        ledgerName={ledgerName}
        ledgers={ledgers.map(({ id, name }) => ({ id, name }))}
        monthlyAllocation={monthlyAllocation}
        purchaseEntries={Object.fromEntries(
          transactions
            .filter((tx) => tx.goalId === goal.id)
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
        onComplete={handleComplete}
        onDeletePurchase={deleteTransaction}
        onEditGoal={handleEditGoal}
        onEditPurchase={(id, data) => updateTransaction({ id, data })}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
