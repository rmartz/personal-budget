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
});

export type FirebaseCreditCard = z.infer<typeof FirebaseCreditCardSchema>;

export interface CreditCard {
  /** The user's local month when it was added (`createdMonthSchema`). */
  createdMonth?: string;
  id: string;
  name: string;
}

export function creditCardToFirebase(
  card: Omit<CreditCard, "id">,
): FirebaseCreditCard {
  return { ...createdMonthField(card.createdMonth), name: card.name };
}

export function firebaseToCreditCard(id: string, data: unknown): CreditCard {
  const parsed = FirebaseCreditCardSchema.parse(data);
  return { ...createdMonthField(parsed.createdMonth), id, name: parsed.name };
}
