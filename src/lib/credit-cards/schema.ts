import { z } from "zod";

import { recordKeySchema } from "@/lib/firebase/record-key";

/** Input contract for adding or renaming a credit card. */
export const creditCardInputSchema = z.object({
  name: z.string().trim().min(1),
});

export type CreditCardInput = z.infer<typeof creditCardInputSchema>;

/**
 * `POST /api/credit-cards`: also the key the dialog made for the card
 * (`newRecordKey`), so a retried create finds it.
 */
export const createCreditCardRequestSchema = creditCardInputSchema.extend({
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
