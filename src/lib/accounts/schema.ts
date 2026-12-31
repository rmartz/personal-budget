import { z } from "zod";

import { calendarDaySchema } from "@/lib/calendar-day";
import { isIsoMonth } from "@/lib/dates";
import { recordKeySchema } from "@/lib/firebase/record-key";
import { createdMonthSchema } from "@/lib/firebase/schema/created-month";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * Input contract for `POST /api/reconciliation-accounts`. Investment holdings
 * are managed on /investments, not here.
 */
export const createAccountSchema = z
  .object({
    /** The user's local month (`createdMonthSchema`). */
    createdMonth: createdMonthSchema,
    /**
     * The key the dialog made for the account (`newRecordKey`), so a retried
     * create finds it.
     */
    id: recordKeySchema.optional(),
    name: z.string().trim().min(1),
    /**
     * What the account holds now, entered as its balance for `month`, the
     * user's local month. It can be negative, as on /reconcile.
     */
    startingBalance: z
      .object({
        amount: z.number(),
        /** The user's own day, which decides the Bills it has paid (#1352). */
        enteredOn: calendarDaySchema.optional(),
        month: z.string().refine(isIsoMonth, "month must be YYYY-MM"),
      })
      .strict()
      .optional(),
    /** The reserve. Optional for every type: a missing one counts as 0. */
    targetFloat: z.number().nonnegative().optional(),
    tier: z.enum(ReconciliationAccountTier),
  })
  .strict();

export type CreateAccountBody = z.infer<typeof createAccountSchema>;

/**
 * Input contract for `PATCH /api/reconciliation-accounts/{id}`: the whole
 * editable account. A missing `targetFloat` removes the stored one.
 */
export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1),
    targetFloat: z.number().nonnegative().optional(),
    tier: z.enum(ReconciliationAccountTier),
  })
  .strict();

export type UpdateAccountBody = z.infer<typeof updateAccountSchema>;

// An id is used as an RTDB key, so it must be a legal single path segment.
export const accountIdSchema = z
  .string()
  .min(1)
  .regex(/^[^.$#[\]/]+$/, "id must be a valid RTDB key");
