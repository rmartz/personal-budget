import { z } from "zod";

import {
  createdMonthField,
  createdMonthSchema,
} from "@/lib/firebase/schema/created-month";

/**
 * A credit card: an account that holds money owed, stored apart from the cash
 * accounts so it can never count toward a cash total. Its balances are entered
 * each month and saved with that month's reconciliation.
 */

/** The days of the month a statement can be due on. */
export const DUE_DAY_MIN = 1;
export const DUE_DAY_MAX = 31;

export const dueDaySchema = z.number().int().min(DUE_DAY_MIN).max(DUE_DAY_MAX);

const FirebaseCreditCardSchema = z.object({
  createdMonth: createdMonthSchema,
  dueDay: dueDaySchema.optional(),
  name: z.string(),
  payingAccountId: z.string().optional(),
  reserveAccountId: z.string().optional(),
});

export type FirebaseCreditCard = z.infer<typeof FirebaseCreditCardSchema>;

export interface CreditCard {
  /** The user's local month when it was added (`createdMonthSchema`). */
  createdMonth?: string;
  /**
   * The day of the month its statement is due, 1–31; unset when the user
   * hasn't said. In a shorter month it falls on the month's last day.
   */
  dueDay?: number;
  id: string;
  name: string;
  /**
   * The Everyday account that pays its statement. Unset, or naming an account
   * that is gone or not in Everyday, the statement sits on Everyday's anchor
   * account (`calculateAccountTargets`).
   */
  payingAccountId?: string;
  /**
   * The Savings account that holds its pending charges, with the same fallback
   * to Savings' anchor account.
   */
  reserveAccountId?: string;
}

function optionalFields(
  card: Pick<CreditCard, "dueDay" | "payingAccountId" | "reserveAccountId">,
) {
  return {
    ...(card.dueDay !== undefined ? { dueDay: card.dueDay } : {}),
    ...(card.payingAccountId !== undefined
      ? { payingAccountId: card.payingAccountId }
      : {}),
    ...(card.reserveAccountId !== undefined
      ? { reserveAccountId: card.reserveAccountId }
      : {}),
  };
}

export function creditCardToFirebase(
  card: Omit<CreditCard, "id">,
): FirebaseCreditCard {
  return {
    ...createdMonthField(card.createdMonth),
    name: card.name,
    ...optionalFields(card),
  };
}

export function firebaseToCreditCard(id: string, data: unknown): CreditCard {
  const parsed = FirebaseCreditCardSchema.parse(data);
  return {
    ...createdMonthField(parsed.createdMonth),
    id,
    name: parsed.name,
    ...optionalFields(parsed),
  };
}
