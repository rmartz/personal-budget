import { z } from "zod";

import { calendarDaySchema } from "@/lib/calendar-day";
import { billPaidMarkSchema } from "@/lib/firebase/schema/reconciliations";

/**
 * Input contract for `PATCH /api/reconciliations/{month}`: the inputs that
 * changed, each set to its new value or to `null` to clear it. Fields not named
 * are left as they are, so the last write to each field wins. The month comes
 * from the path, and `updatedAt` is set server-side.
 */

// An id is used as an RTDB key, so it must be a legal single path segment.
const idSchema = z
  .string()
  .min(1)
  .regex(/^[^.$#[\]/]+$/, "id must be a valid RTDB key");

const amountSchema = z.number().nullable();

const amountsPatchSchema = z.record(idSchema, amountSchema);

export const reconciliationPatchSchema = z
  .object({
    accountBalances: amountsPatchSchema.optional(),
    // Recorded trades replace it (#1080): a value entered before them can be
    // cleared, but no longer set.
    alreadyInvestedThisMonth: z.null().optional(),
    cardBalances: z
      .record(
        idSchema,
        z
          .object({
            statementBalance: amountSchema.optional(),
            totalBalance: amountSchema.optional(),
          })
          .strict(),
      )
      .optional(),
    holdingBalances: amountsPatchSchema.optional(),
    /**
     * Corrections to which Bill payments count as paid (#1352), by
     * transaction id: a mark (`billPaidMarkSchema`), or `null` to go by the
     * day the balance was entered. None changes the payment itself.
     */
    paidBillPayments: z
      .record(idSchema, billPaidMarkSchema.nullable())
      .optional(),
    /**
     * The user's own day the balances were entered (#1080): today, or an
     * earlier one for an edit only being sent now (#1352). A holding balance
     * set or cleared is also that day's entry in the holding's value history,
     * when the day falls in the month, and a cash balance keeps it as the day
     * it was entered. Without it, the earliest day it is anywhere is used.
     */
    valuesDate: calendarDaySchema.optional(),
  })
  .strict();

export type ReconciliationPatch = z.infer<typeof reconciliationPatchSchema>;

/**
 * The patch as RTDB paths under the month's record, for one multi-path update:
 * `null` removes a value, and a card's record goes once both balances have. It
 * covers the amounts; `paidMarkPaths` has the Paid marks.
 */
export function patchPaths(
  patch: ReconciliationPatch,
): Record<string, number | null> {
  const { alreadyInvestedThisMonth, cardBalances } = patch;
  // `valuesDate` names a day, not an input, so it is no path of the month's.
  const amounts = {
    accountBalances: patch.accountBalances ?? {},
    holdingBalances: patch.holdingBalances ?? {},
  };
  return {
    ...Object.fromEntries(
      Object.entries(amounts).flatMap(([group, values]) =>
        Object.entries(values).map(([id, value]) => [`${group}/${id}`, value]),
      ),
    ),
    ...Object.fromEntries(
      Object.entries(cardBalances ?? {}).flatMap(([id, balances]) =>
        Object.entries(balances).map(([field, value]) => [
          `cardBalances/${id}/${field}`,
          value,
        ]),
      ),
    ),
    ...(alreadyInvestedThisMonth !== undefined
      ? { alreadyInvestedThisMonth }
      : {}),
  };
}

/**
 * The patch for a card's changed balances: only the balances named are sent,
 * so one left alone keeps any edit made elsewhere. `null` clears a balance.
 */
export function cardBalancesPatch(
  cardId: string,
  changes: Record<string, number | null>,
): ReconciliationPatch {
  const { statementBalance, totalBalance } = changes;
  return {
    cardBalances: {
      [cardId]: {
        ...(statementBalance === undefined ? {} : { statementBalance }),
        ...(totalBalance === undefined ? {} : { totalBalance }),
      },
    },
  };
}
