import {
  get,
  getDatabase,
  push,
  ref,
  remove,
  runTransaction,
  set,
  update,
} from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  type FirebaseBudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";

function db() {
  return getDatabase(getClientApp());
}

function savingsGoalsRef(uid: string, ledgerId: string) {
  return ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`);
}

function savingsGoalRef(uid: string, ledgerId: string, id: string) {
  return ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}/${id}`);
}

export async function getSavingsGoals(
  uid: string,
  ledgerId: string,
): Promise<BudgetLedgerSavingsGoal[]> {
  const snapshot = await get(savingsGoalsRef(uid, ledgerId));
  if (!snapshot.exists()) {
    return [];
  }
  const data = snapshot.val() as Record<string, unknown>;
  return parseCollection(data, (id, entry) =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
  );
}

export async function createSavingsGoal(
  uid: string,
  ledgerId: string,
  data: Omit<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
): Promise<BudgetLedgerSavingsGoal> {
  const newRef = push(savingsGoalsRef(uid, ledgerId));
  if (!newRef.key) {
    throw new Error("Failed to generate savings goal key");
  }
  await set(newRef, budgetLedgerSavingsGoalToFirebase(data));
  return { id: newRef.key, ledgerId, ...data };
}

export async function updateSavingsGoal(
  uid: string,
  ledgerId: string,
  id: string,
  data: Partial<Omit<BudgetLedgerSavingsGoal, "id" | "ledgerId" | "purchases">>,
): Promise<void> {
  const updates: Partial<FirebaseBudgetLedgerSavingsGoal> = {};
  if (data.name !== undefined) {
    updates.name = data.name;
  }
  if (data.targetAmount !== undefined) {
    updates.targetAmount = data.targetAmount;
  }
  if (data.fundedAmount !== undefined) {
    updates.fundedAmount = data.fundedAmount;
  }
  if (data.priority !== undefined) {
    updates.priority = data.priority;
  }
  await update(savingsGoalRef(uid, ledgerId, id), updates);
}

export async function deleteSavingsGoal(
  uid: string,
  ledgerId: string,
  id: string,
): Promise<void> {
  await remove(savingsGoalRef(uid, ledgerId, id));
}

export async function deleteSavingsGoalAndReorder(
  uid: string,
  ledgerId: string,
  id: string,
): Promise<void> {
  await runTransaction(savingsGoalsRef(uid, ledgerId), (current) => {
    if (current === null) {
      return current;
    }
    const data = current as Record<string, FirebaseBudgetLedgerSavingsGoal>;
    const remaining = Object.entries(data)
      .filter(([goalId]) => goalId !== id)
      .map(([goalId, entry]) =>
        firebaseToBudgetLedgerSavingsGoal(goalId, ledgerId, entry),
      )
      .sort((a, b) => a.priority - b.priority);

    const updated: Record<string, FirebaseBudgetLedgerSavingsGoal> = {};
    remaining.forEach((goal, index) => {
      updated[goal.id] = budgetLedgerSavingsGoalToFirebase({
        ...goal,
        priority: index + 1,
      });
    });
    return updated;
  });
}

export interface EditSavingsGoalInput {
  name: string;
  targetAmount: number;
  /** The ledger the goal belongs to; a different one moves the goal there. */
  ledgerId: string;
}

/**
 * Saves a goal's name and target, and moves it to another ledger when
 * `data.ledgerId` differs from its own. A moved goal keeps its funding and
 * goes last in the new ledger's priorities; the goals left behind close up.
 * A goal with purchases can't move: their expenses stay in its ledger.
 */
export async function editSavingsGoal(
  uid: string,
  goal: BudgetLedgerSavingsGoal,
  data: EditSavingsGoalInput,
): Promise<void> {
  if (data.ledgerId === goal.ledgerId) {
    await updateSavingsGoal(uid, goal.ledgerId, goal.id, {
      name: data.name,
      targetAmount: data.targetAmount,
    });
    return;
  }
  const [stayingGoals, destinationGoals] = await Promise.all([
    getSavingsGoals(uid, goal.ledgerId),
    getSavingsGoals(uid, data.ledgerId),
  ]);
  // Move what is stored, not what the caller last saw.
  const stored = stayingGoals.find((g) => g.id === goal.id);
  if (stored === undefined) {
    throw new Error(`Savings goal ${goal.id} no longer exists`);
  }
  if (stored.purchases.length > 0) {
    throw new Error(`Savings goal ${goal.id} has purchases and can't move`);
  }
  const remaining = stayingGoals
    .filter((g) => g.id !== goal.id)
    .sort((a, b) => a.priority - b.priority);
  const goalsPath = "budgetLedgerSavingsGoals";
  // One multi-path write, so the goal is never in both ledgers or neither.
  await update(ref(db(), `users/${uid}`), {
    [`${goalsPath}/${goal.ledgerId}/${goal.id}`]: null,
    [`${goalsPath}/${data.ledgerId}/${goal.id}`]:
      budgetLedgerSavingsGoalToFirebase({
        ...stored,
        name: data.name,
        targetAmount: data.targetAmount,
        priority: destinationGoals.length + 1,
      }),
    ...Object.fromEntries(
      remaining.map((g, index) => [
        `${goalsPath}/${goal.ledgerId}/${g.id}/priority`,
        index + 1,
      ]),
    ),
  });
}
