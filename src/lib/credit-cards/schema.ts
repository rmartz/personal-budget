import { z } from "zod";

import { recordKeySchema } from "@/lib/firebase/record-key";
import {
  createdMonthSchema,
  type WithCreatedMonth,
} from "@/lib/firebase/schema/created-month";
import { dueDaySchema } from "@/lib/firebase/schema/credit-cards";

// An id is used as an RTDB key, so it must be a legal single path segment.
const rtdbKeySchema = z
  .string()
  .min(1)
  .regex(/^[^.$#[\]/]+$/, "id must be a valid RTDB key");

/**
 * Input contract for adding or editing a credit card. An account left out is
 * any account of its type: the Everyday account that pays the statement
 * (`payingAccountId`) and the Savings account that holds pending charges
 * (`reserveAccountId`). The day its statement is due (`dueDay`, 1–31) is
 * optional too. An edit without one of these clears it.
 */
export const creditCardInputSchema = z.object({
  dueDay: dueDaySchema.optional(),
  name: z.string().trim().min(1),
  payingAccountId: rtdbKeySchema.optional(),
  reserveAccountId: rtdbKeySchema.optional(),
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

export const creditCardIdSchema = rtdbKeySchema;
