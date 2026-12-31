import { formatIsoTimestamp, parseIsoTimestamp } from "@/lib/dates";
import type { SavingsGoalBill } from "@/lib/firebase/schema/savings-goals/bill-types";
import {
  type FirebaseBudgetLedgerSavingsGoal,
  FirebaseBudgetLedgerSavingsGoalSchema,
  type FirebaseSavingsGoalBill,
  type FirebaseSavingsGoalPurchase,
} from "@/lib/firebase/schema/savings-goals/firebase";
import type {
  BudgetLedgerSavingsGoal,
  SavingsGoalPurchase,
} from "@/lib/firebase/schema/savings-goals/types";

export function savingsGoalPurchaseToFirebase(
  purchase: Omit<SavingsGoalPurchase, "id">,
): FirebaseSavingsGoalPurchase {
  return {
    amount: purchase.amount,
    date: purchase.date,
    ...(purchase.transactionId !== undefined
      ? { transactionId: purchase.transactionId }
      : {}),
  };
}

/**
 * A Bill's part, leaving out what is unset. Never both a paying account and
 * a card.
 */
export function savingsGoalBillToFirebase(
  bill: SavingsGoalBill,
): FirebaseSavingsGoalBill {
  if (bill.payingAccountId !== undefined && bill.cardId !== undefined) {
    throw new Error("A Bill is paid from an account or a card, not both");
  }
  return {
    nextDueOn: bill.nextDueOn,
    ...(bill.isFixed === true ? { isFixed: true } : {}),
    ...(bill.payingAccountId !== undefined
      ? { payingAccountId: bill.payingAccountId }
      : {}),
    ...(bill.cardId !== undefined ? { cardId: bill.cardId } : {}),
  };
}

/** A stored Bill part, read, leaving out what is unset. */
export function firebaseToSavingsGoalBill(
  bill: FirebaseSavingsGoalBill,
): SavingsGoalBill {
  return {
    nextDueOn: bill.nextDueOn,
    ...(bill.isFixed === true ? { isFixed: true } : {}),
    ...(bill.payingAccountId !== undefined
      ? { payingAccountId: bill.payingAccountId }
      : {}),
    ...(bill.cardId !== undefined ? { cardId: bill.cardId } : {}),
  };
}

export function budgetLedgerSavingsGoalToFirebase(
  goal: Omit<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
): FirebaseBudgetLedgerSavingsGoal {
  // The read refuses such a record (#1082), so it is never written.
  if (
    goal.targetAmount === undefined &&
    (goal.refills !== true ||
      (goal.monthlyAmount === undefined && goal.periodAmount === undefined))
  ) {
    throw new Error("Only a budget with a monthly amount can have no cap");
  }
  if (
    (goal.cadence === undefined) !== (goal.periodAmount === undefined) ||
    (goal.cadence !== undefined &&
      (goal.refills !== true || goal.monthlyAmount !== undefined)) ||
    (goal.bill !== undefined && goal.cadence === undefined)
  ) {
    throw new Error("A cadence needs a period amount, on a budget");
  }
  return {
    name: goal.name,
    ...(goal.targetAmount !== undefined
      ? { targetAmount: goal.targetAmount }
      : {}),
    priority: goal.priority,
    ...(goal.closedByPurchase !== undefined
      ? { closedByPurchase: goal.closedByPurchase }
      : {}),
    ...(goal.refills === true ? { refills: true } : {}),
    ...(goal.monthlyAmount !== undefined
      ? { monthlyAmount: goal.monthlyAmount }
      : {}),
    ...(goal.cadence !== undefined ? { cadence: goal.cadence } : {}),
    ...(goal.periodAmount !== undefined
      ? { periodAmount: goal.periodAmount }
      : {}),
    ...(goal.bill !== undefined
      ? { bill: savingsGoalBillToFirebase(goal.bill) }
      : {}),
    ...(goal.paymentChanges !== undefined &&
    Object.keys(goal.paymentChanges).length > 0
      ? { paymentChanges: goal.paymentChanges }
      : {}),
    ...(goal.openingAmount !== undefined
      ? { openingAmount: goal.openingAmount }
      : {}),
    ...(goal.createdAt !== undefined ? { createdAt: goal.createdAt } : {}),
    ...(goal.createdAtTime !== undefined
      ? { createdAtTime: goal.createdAtTime }
      : {}),
    ...(goal.closedAt !== undefined ? { closedAt: goal.closedAt } : {}),
    ...(goal.deletedAt !== undefined ? { deletedAt: goal.deletedAt } : {}),
    ...(goal.movedGoalId !== undefined
      ? { movedGoalId: goal.movedGoalId }
      : {}),
    ...(goal.arrivalTransferId !== undefined
      ? { arrivalTransferId: goal.arrivalTransferId }
      : {}),
    ...(goal.closedPeriods.length > 0
      ? {
          closedPeriods: Object.fromEntries(
            goal.closedPeriods.map((period) => [period.closedAt, period]),
          ),
        }
      : {}),
    ...(goal.priorSettings !== undefined &&
    Object.keys(goal.priorSettings).length > 0
      ? { priorSettings: goal.priorSettings }
      : {}),
    ...(goal.purchases.length > 0
      ? {
          purchases: Object.fromEntries(
            goal.purchases.map(({ id, ...purchase }) => [
              id,
              savingsGoalPurchaseToFirebase(purchase),
            ]),
          ),
        }
      : {}),
  };
}

export function firebaseToBudgetLedgerSavingsGoal(
  id: string,
  ledgerId: string,
  data: unknown,
): BudgetLedgerSavingsGoal {
  const parsed = FirebaseBudgetLedgerSavingsGoalSchema.parse(data);
  const goal: BudgetLedgerSavingsGoal = {
    id,
    ledgerId,
    name: parsed.name,
    ...(parsed.targetAmount !== undefined
      ? { targetAmount: parsed.targetAmount }
      : {}),
    priority: parsed.priority,
    ...(parsed.createdAt !== undefined ? { createdAt: parsed.createdAt } : {}),
    // Read into one form, so it compares as text with a transaction's
    // formatted `createdAt`.
    ...(parsed.createdAtTime !== undefined
      ? {
          createdAtTime: formatIsoTimestamp(
            parseIsoTimestamp(parsed.createdAtTime),
          ),
        }
      : {}),
    ...(parsed.refills === true ? { refills: true } : {}),
    ...(parsed.monthlyAmount !== undefined
      ? { monthlyAmount: parsed.monthlyAmount }
      : {}),
    ...(parsed.cadence !== undefined ? { cadence: parsed.cadence } : {}),
    ...(parsed.periodAmount !== undefined
      ? { periodAmount: parsed.periodAmount }
      : {}),
    ...(parsed.bill !== undefined
      ? { bill: firebaseToSavingsGoalBill(parsed.bill) }
      : {}),
    ...(parsed.paymentChanges !== undefined
      ? { paymentChanges: parsed.paymentChanges }
      : {}),
    ...(parsed.openingAmount !== undefined
      ? { openingAmount: parsed.openingAmount }
      : {}),
    ...(parsed.closedAt !== undefined ? { closedAt: parsed.closedAt } : {}),
    ...(parsed.deletedAt !== undefined ? { deletedAt: parsed.deletedAt } : {}),
    ...(parsed.movedGoalId !== undefined
      ? { movedGoalId: parsed.movedGoalId }
      : {}),
    ...(parsed.arrivalTransferId !== undefined
      ? { arrivalTransferId: parsed.arrivalTransferId }
      : {}),
    closedPeriods: Object.values(parsed.closedPeriods ?? {}).sort((a, b) =>
      a.closedAt.localeCompare(b.closedAt),
    ),
    ...(parsed.priorSettings !== undefined
      ? { priorSettings: parsed.priorSettings }
      : {}),
    purchases: Object.entries(parsed.purchases ?? {})
      .map(([purchaseId, purchase]) => ({
        id: purchaseId,
        amount: purchase.amount,
        date: purchase.date,
        ...(purchase.transactionId !== undefined
          ? { transactionId: purchase.transactionId }
          : {}),
      }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
  };
  const closedByPurchase = closingPurchaseOf(parsed);
  return closedByPurchase === undefined ? goal : { ...goal, closedByPurchase };
}

/**
 * The purchase a closed goal closed on. Stored as `closedByPurchase` since
 * #768; before that, a single-purchase goal (`kind` "single") closed on its
 * latest purchase. A budget never closed on a purchase.
 */
function closingPurchaseOf(
  parsed: FirebaseBudgetLedgerSavingsGoal,
): string | undefined {
  if (parsed.closedAt === undefined) return undefined;
  if (parsed.closedByPurchase !== undefined) return parsed.closedByPurchase;
  if (parsed.kind !== "single" || parsed.refills === true) return undefined;
  return Object.entries(parsed.purchases ?? {})
    .sort(
      ([aId, a], [bId, b]) =>
        a.date.localeCompare(b.date) || aId.localeCompare(bId),
    )
    .at(-1)?.[0];
}
