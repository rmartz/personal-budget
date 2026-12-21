import { z } from "zod";

import { recordKeySchema } from "@/lib/firebase/record-key";
import {
  createdMonthSchema,
  type WithCreatedMonth,
} from "@/lib/firebase/schema/created-month";

/** Input contract for adding or renaming a credit card. */
export const creditCardInputSchema = z.object({
  name: z.string().trim().min(1),
});

export type CreditCardInput = z.infer<typeof creditCardInputSchema>;

/**
 * A card to add: also the user's local month (`createdMonthSchema`), which
 * renaming never changes.
 */
export type CreateCreditCardInput = WithCreatedMonth<CreditCardInput>;

/**
 * `POST /api/credit-cards`: a card to add, with the key the dialog made for it
 * (`newRecordKey`), so a retried create finds it.
 */
export const createCreditCardRequestSchema = creditCardInputSchema.extend({
  createdMonth: createdMonthSchema,
  id: recordKeySchema.optional(),
});

export type CreateCreditCardRequest = z.infer<
  typeof createCreditCardRequestSchema
>;

// An id is used as an RTDB key, so it must be a legal single path segment.
export const creditCardIdSchema = z
  .string()
  .min(1)
  .regex(/^[^.$#[\]/]+$/, "id must be a valid RTDB key");
