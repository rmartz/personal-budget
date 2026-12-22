import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import type { FirebaseBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { moveGoalWithFunding } from "@/lib/goal-move-with-funding";
import type { StoredUserData } from "@/lib/user-data";

export function makeStoredTransaction(
  type: "deposit" | "expense",
  date: string,
  amount: number,
) {
  return {
    type,
    date,
    amount,
    description: type === "deposit" ? "Paycheck" : "Groceries",
    createdAt: `${date}T12:00:00.000Z`,
    order: "V",
  };
}

export function makeGoal(
  name: string,
  targetAmount: number,
  priority: number,
  extra: Partial<FirebaseBudgetLedgerSavingsGoal> = {},
): FirebaseBudgetLedgerSavingsGoal {
  return { name, targetAmount, priority, ...extra };
}

/** Moves `goalId` out of ledger "home" into ledger "away" on `movedAt`. */
export function moveOut(
  data: StoredUserData,
  goalId: string,
  movedAt: string,
  tombstoneId = `${goalId}-left`,
  fromLedgerId = "home",
  toLedgerId = "away",
): StoredUserData {
  const goal = data.budgetLedgerSavingsGoals?.[fromLedgerId]?.[goalId];
  if (goal?.targetAmount === undefined) throw new Error(`No goal ${goalId}`);
  const result = moveGoalWithFunding(data, {
    goalId,
    movedAt,
    tombstoneId,
    transferOutId: `out-${tombstoneId}`,
    transferInId: `in-${tombstoneId}`,
    now: new Date(`${movedAt}T12:00:00.000Z`),
    fromLedgerId,
    toLedgerId,
    name: goal.name,
    targetAmount: goal.targetAmount,
  });
  if (!result.ok) throw new Error(result.reason);
  return result.data;
}

export function replayHome(data: StoredUserData) {
  return computeLedgerGoalFunding(
    parseCollection(
      "budgetLedgerSavingsGoals/home",
      data.budgetLedgerSavingsGoals?.["home"],
      (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, "home", entry),
    ),
    parseCollection(
      "budgetLedgerTransactions/home",
      data.budgetLedgerTransactions?.["home"],
      (id, entry) => firebaseToBudgetLedgerTransaction(id, "home", entry),
    ),
  );
}

/** The funding of `goalIds` in ledger "home", and its unassigned money. */
export function fundingLeftBehind(data: StoredUserData, goalIds: string[]) {
  const { funded, unassigned } = replayHome(data);
  return {
    funded: Object.fromEntries(goalIds.map((id) => [id, funded[id]])),
    unassigned,
  };
}
