import { z } from "zod";

import { isIsoMonth } from "@/lib/dates";
import { recordKeySchema } from "@/lib/firebase/record-key";
import { createdMonthSchema } from "@/lib/firebase/schema/created-month";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";

/**
 * Input contract for `POST /api/reconciliation-accounts`. Only cash accounts
 * are created here: investment holdings are managed on /investments.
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
        month: z.string().refine(isIsoMonth, "month must be YYYY-MM"),
      })
      .strict()
      .optional(),
    /** The reserve. Optional for every type: a missing one counts as 0. */
    targetFloat: z.number().nonnegative().optional(),
    tier: z
      .enum(ReconciliationAccountTier)
      .refine((tier) => CASH_TIERS.has(tier), "tier must be a cash tier"),
  })
  .strict();

export type CreateAccountBody = z.infer<typeof createAccountSchema>;
