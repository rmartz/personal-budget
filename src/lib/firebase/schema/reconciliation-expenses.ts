import { z } from "zod";

import {
  createdMonthField,
  createdMonthSchema,
} from "@/lib/firebase/schema/created-month";

const FirebaseReconciliationExpenseSchema = z.object({
  cardId: z.string().optional(),
  createdMonth: createdMonthSchema,
  isFixed: z.boolean().optional(),
  name: z.string(),
  payingAccountId: z.string().optional(),
  typicalAmount: z.number(),
});

export type FirebaseReconciliationExpense = z.infer<
  typeof FirebaseReconciliationExpenseSchema
>;

export interface ReconciliationExpense {
  /**
   * The credit card the expense is charged to. The card's own balances cover
   * it, so it counts toward no tier target (`countsTowardTarget`).
   */
  cardId?: string;
  /** The user's local month when it was added (`createdMonthSchema`). */
  createdMonth?: string;
  id: string;
  /**
   * The amount is the same every month, so /reconcile doesn't ask for it.
   * Absent on expenses saved before the setting, which count as varying.
   */
  isFixed?: boolean;
  name: string;
  /**
   * The Everyday account that pays it. Unset, or naming an account that is
   * gone or not in Everyday, the bill sits on Everyday's anchor account
   * (`calculateAccountTargets`). Never set together with `cardId`.
   */
  payingAccountId?: string;
  typicalAmount: number;
}

/**
 * Whether the expense counts toward a tier target. One charged to a card is
 * covered by the card's balances; every other one is paid from short-term
 * cash (`calculateTierTargets`).
 */
export function countsTowardTarget({
  cardId,
}: Pick<ReconciliationExpense, "cardId">): boolean {
  return cardId === undefined;
}

export function reconciliationExpenseToFirebase(
  expense: Omit<ReconciliationExpense, "id">,
): FirebaseReconciliationExpense {
  return {
    ...(expense.cardId !== undefined ? { cardId: expense.cardId } : {}),
    ...createdMonthField(expense.createdMonth),
    ...(expense.isFixed !== undefined ? { isFixed: expense.isFixed } : {}),
    name: expense.name,
    ...(expense.payingAccountId !== undefined
      ? { payingAccountId: expense.payingAccountId }
      : {}),
    typicalAmount: expense.typicalAmount,
  };
}

export function firebaseToReconciliationExpense(
  id: string,
  data: unknown,
): ReconciliationExpense {
  const parsed = FirebaseReconciliationExpenseSchema.parse(data);
  return {
    ...(parsed.cardId !== undefined ? { cardId: parsed.cardId } : {}),
    ...createdMonthField(parsed.createdMonth),
    id,
    ...(parsed.isFixed !== undefined ? { isFixed: parsed.isFixed } : {}),
    name: parsed.name,
    ...(parsed.payingAccountId !== undefined
      ? { payingAccountId: parsed.payingAccountId }
      : {}),
    typicalAmount: parsed.typicalAmount,
  };
}
