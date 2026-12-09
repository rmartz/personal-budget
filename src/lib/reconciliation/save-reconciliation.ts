import { z } from "zod";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * Input contract for saving a month's reconciliation, validated at every
 * boundary that writes one (the HTTP endpoint the UI calls, and later MCP
 * tools). The month comes from the path, and the save time is set server-side.
 */

// An id is used as an RTDB key, so it must be a legal single path segment.
const idSchema = z
  .string()
  .min(1)
  .regex(/^[^.$#[\]/]+$/, "id must be a valid RTDB key");

const amountsSchema = z.record(idSchema, z.number());

const tierAmountsSchema = z.object({
  longTerm: z.number(),
  reserve: z.number(),
  shortTerm: z.number(),
});

const resultSchema = z.object({
  cashBalances: tierAmountsSchema,
  grossInvestmentTarget: z.number(),
  holdingAllocations: z.array(
    z.object({ accountId: idSchema, allocatedAmount: z.number() }),
  ),
  investmentMargin: z.number(),
  ledgerCash: z.number(),
  recommendedInvestment: z.number(),
  tierTargets: tierAmountsSchema,
  tierTransfers: z.array(
    z.object({
      amount: z.number(),
      from: z.enum(ReconciliationAccountTier),
      to: z.enum(ReconciliationAccountTier),
    }),
  ),
  unallocatedCash: z.number(),
});

export const saveReconciliationSchema = z.object({
  accountBalances: amountsSchema,
  alreadyInvestedThisMonth: z.number().nonnegative(),
  expenseAmounts: amountsSchema,
  holdingBalances: amountsSchema,
  result: resultSchema.optional(),
});

export type SaveReconciliationInput = z.infer<typeof saveReconciliationSchema>;
