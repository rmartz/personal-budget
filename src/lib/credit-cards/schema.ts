import { z } from "zod";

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
 * Input contract for adding a credit card: also the user's local month
 * (`createdMonthSchema`), which renaming never changes.
 */
export const createCreditCardSchema = creditCardInputSchema.extend({
  createdMonth: createdMonthSchema,
});

export type CreateCreditCardInput = WithCreatedMonth<CreditCardInput>;

// An id is used as an RTDB key, so it must be a legal single path segment.
export const creditCardIdSchema = z
  .string()
  .min(1)
  .regex(/^[^.$#[\]/]+$/, "id must be a valid RTDB key");
