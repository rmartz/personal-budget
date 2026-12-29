"use client";

import { useSearchParams } from "next/navigation";

import { GOALS_LEDGER_PARAM } from "@/components/goals/goals-href";
import { GoalsListView } from "@/components/goals/GoalsListView";
import { useGoalsNewGoal } from "@/components/goals/use-goals-new-goal";
import { useGoalsSort } from "@/components/goals/use-goals-sort";
import { useGoalsStatus } from "@/components/goals/use-goals-status";
import { NewSavingsGoalDialog } from "@/components/savings-goals/NewSavingsGoalDialog";
import { useAllFundedSavingsGoals } from "@/hooks/use-all-funded-savings-goals";
import { useAuth } from "@/hooks/use-auth";
import { useLedgers } from "@/hooks/use-ledgers";

/**
 * The Goals page: every goal, or one ledger's when its URL names one, on the
 * tab `?status=` names (`goalsHref`), open goals in the order `?sort=` names
 * (`useGoalsSort`). It reads the URL, so its page wraps it in
 * Suspense.
 */
export function GoalsPageContent() {
  // `?ledger=<id>` shows one ledger's goals (#869); an empty one filters nothing.
  const ledgerParam = useSearchParams().get(GOALS_LEDGER_PARAM);
  const ledgerFilter =
    ledgerParam === null || ledgerParam === "" ? undefined : ledgerParam;
  const { status, selectStatus } = useGoalsStatus();
  const { sort, selectSort } = useGoalsSort();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const {
    goals,
    goalEtas,
    isLoading: goalsLoading,
    error: goalsError,
  } = useAllFundedSavingsGoals(uid);
  const { ledgers } = useLedgers(uid);
  const newGoal = useGoalsNewGoal(uid, ledgers, ledgerFilter);

  if (authLoading || !user) {
    return null;
  }

  const ledgerNames = Object.fromEntries(
    ledgers.map((ledger) => [ledger.id, ledger.name]),
  );
  const ledgerCashCaps = Object.fromEntries(
    ledgers.flatMap((ledger) =>
      ledger.cashCap === undefined ? [] : [[ledger.id, ledger.cashCap]],
    ),
  );

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <GoalsListView
        goals={goals}
        goalEtas={goalEtas}
        ledgerCashCaps={ledgerCashCaps}
        ledgerNames={ledgerNames}
        isLoading={goalsLoading}
        error={goalsError}
        ledgerFilter={ledgerFilter}
        status={status}
        onStatusChange={selectStatus}
        sort={sort}
        onSortChange={selectSort}
        onAddGoal={newGoal.openDialog}
      />
      <NewSavingsGoalDialog {...newGoal.dialogProps} />
    </div>
  );
}
