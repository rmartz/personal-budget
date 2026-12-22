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

const FirebaseCreditCardSchema = z.object({
  createdMonth: createdMonthSchema,
  name: z.string(),
  payingAccountId: z.string().optional(),
  reserveAccountId: z.string().optional(),
});

export type FirebaseCreditCard = z.infer<typeof FirebaseCreditCardSchema>;

export interface CreditCard {
  /** The user's local month when it was added (`createdMonthSchema`). */
  createdMonth?: string;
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

function accountFields(
  card: Pick<CreditCard, "payingAccountId" | "reserveAccountId">,
) {
  return {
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
    ...accountFields(card),
  };
}

export function firebaseToCreditCard(id: string, data: unknown): CreditCard {
  const parsed = FirebaseCreditCardSchema.parse(data);
  return {
    ...createdMonthField(parsed.createdMonth),
    id,
    name: parsed.name,
    ...accountFields(parsed),
  };
}
