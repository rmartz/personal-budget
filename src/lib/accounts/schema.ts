import { z } from "zod";

import { isIsoMonth } from "@/lib/dates";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";

/**
 * Input contract for `POST /api/reconciliation-accounts`. Only cash accounts
 * are created here: investment holdings are managed on /investments.
 */
export const createAccountSchema = z
  .object({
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
    targetFloat: z.number().nonnegative().optional(),
    tier: z
      .enum(ReconciliationAccountTier)
      .refine((tier) => CASH_TIERS.has(tier), "tier must be a cash tier"),
  })
  .strict()
  .refine(
    ({ targetFloat, tier }) =>
      targetFloat !== undefined || tier === ReconciliationAccountTier.LongTerm,
    { error: "targetFloat is required", path: ["targetFloat"] },
  );

export type CreateAccountBody = z.infer<typeof createAccountSchema>;
