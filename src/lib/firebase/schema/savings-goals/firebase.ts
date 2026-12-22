import { z } from "zod";

import { calendarDaySchema } from "@/lib/calendar-day";

/**
 * How a goal was paid for before #768: a single-purchase goal closed when its
 * purchase was recorded. No longer written; read only to find the purchase
 * an older goal closed on (see the converter).
 */
const LEGACY_SAVINGS_GOAL_KINDS = ["multi", "single"] as const;

const FirebaseSavingsGoalPurchaseSchema = z.object({
  amount: z.number(),
  date: z.string(),
  transactionId: z.string().optional(),
});

const FirebaseSavingsGoalClosedPeriodSchema = z.object({
  closedAt: calendarDaySchema,
  reopenedAt: calendarDaySchema,
});

// A setting added later goes in as an optional field: older entries lack it,
// and the settings in force then are its default.
const FirebaseSavingsGoalSettingsSchema = z.object({
  priority: z.number(),
  // Absent only on a budget with no cap then (#1082).
  targetAmount: z.number().optional(),
  // A budget's monthly amount then; absent means none (#759).
  monthlyAmount: z.number().positive().optional(),
});

// A goal's funding is derived from its ledger (`computeLedgerGoalFunding`), so
// it is not stored. A `fundedAmount` saved before that is ignored.
export const FirebaseBudgetLedgerSavingsGoalSchema = z
  .object({
    name: z.string(),
    // A goal's target, a budget's cap. Absent only on a budget with no cap
    // (#1082); see the refinement below.
    targetAmount: z.number().optional(),
    priority: z.number(),
    // Absent on goals saved before it existed; see `isGoalOpenOn`.
    createdAt: calendarDaySchema.optional(),
    // Absent on goals saved before it existed (#1039).
    createdAtTime: z.iso.datetime().optional(),
    purchases: z
      .record(z.string(), FirebaseSavingsGoalPurchaseSchema)
      .optional(),
    // The purchase recorded with "Record and close goal", which closed the
    // goal; absent on a goal closed by hand, or open.
    closedByPurchase: z.string().optional(),
    // Legacy (#768): written by older versions, read only by the converter.
    kind: z.enum(LEGACY_SAVINGS_GOAL_KINDS).optional(),
    // Present only on a budget.
    refills: z.literal(true).optional(),
    // A budget's monthly allowance; absent means no monthly limit.
    monthlyAmount: z.number().positive().optional(),
    // What it takes from the ledger's free money when created (#1068).
    openingAmount: z.number().positive().optional(),
    closedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    // Keyed by the period's `closedAt`.
    closedPeriods: z
      .record(z.string(), FirebaseSavingsGoalClosedPeriodSchema)
      .optional(),
    // A deleted goal is kept, hidden, so its past funding still replays.
    deletedAt: calendarDaySchema.optional(),
    movedGoalId: z.string().optional(),
    // The `transferId` of the transfer that brought the goal to this ledger.
    arrivalTransferId: z.string().optional(),
    // Keyed by the calendar day each change took effect; see `goalSettingsOn`.
    priorSettings: z
      .record(calendarDaySchema, FirebaseSavingsGoalSettingsSchema)
      .optional(),
  })
  // Only a budget can go without a cap, and then it needs a monthly amount to
  // bound what it collects (#1082). Every goal has a target, then and now.
  .refine(
    (goal) =>
      goal.refills === true
        ? goal.targetAmount !== undefined || goal.monthlyAmount !== undefined
        : goal.targetAmount !== undefined &&
          Object.values(goal.priorSettings ?? {}).every(
            (settings) => settings.targetAmount !== undefined,
          ),
    { error: "Only a budget with a monthly amount can have no cap" },
  );

export type FirebaseSavingsGoalPurchase = z.infer<
  typeof FirebaseSavingsGoalPurchaseSchema
>;

export type FirebaseBudgetLedgerSavingsGoal = z.infer<
  typeof FirebaseBudgetLedgerSavingsGoalSchema
>;
