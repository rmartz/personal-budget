import { z } from "zod";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";

import type {
  ReconciliationInputs,
  ReconciliationResult,
} from "./reconciliation-result";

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

/** The values entered on /reconcile, as the engine takes them. */
export type ReconciliationEntryValues = Pick<
  ReconciliationInputs,
  | "accountBalances"
  | "alreadyInvestedThisMonth"
  | "expenseAmounts"
  | "holdingBalances"
>;

function enteredAmounts(
  amounts: Record<string, number | undefined>,
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(amounts).filter(
      (entry): entry is [string, number] => entry[1] !== undefined,
    ),
  );
}

/** The save payload for the entries; blank values are left out. */
export function toSaveReconciliationInput(
  entries: ReconciliationEntryValues,
  result: ReconciliationResult | undefined,
): SaveReconciliationInput {
  return {
    accountBalances: enteredAmounts(entries.accountBalances),
    alreadyInvestedThisMonth: entries.alreadyInvestedThisMonth,
    expenseAmounts: enteredAmounts(entries.expenseAmounts),
    holdingBalances: enteredAmounts(entries.holdingBalances),
    ...(result !== undefined ? { result } : {}),
  };
}

function sameAmounts(
  a: Record<string, number>,
  b: Record<string, number>,
): boolean {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k])
  );
}

/** Whether the entries are the ones the month was saved with. */
export function entriesMatchSaved(
  entries: ReconciliationEntryValues,
  saved: Pick<Reconciliation, keyof ReconciliationEntryValues>,
): boolean {
  const input = toSaveReconciliationInput(entries, undefined);
  return (
    input.alreadyInvestedThisMonth === saved.alreadyInvestedThisMonth &&
    sameAmounts(input.accountBalances, saved.accountBalances) &&
    sameAmounts(input.expenseAmounts, saved.expenseAmounts) &&
    sameAmounts(input.holdingBalances, saved.holdingBalances)
  );
}
