import { z } from "zod";

import { calendarDaySchema } from "@/lib/calendar-day";
import { assertValidCadence, type Cadence } from "@/lib/schedule";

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

// A cadence (#1291), checked as the schedule module reads it: a stored shape
// no schedule can follow (an every of 0, a second day equal to the anchor's)
// reads as a bad record rather than looping or crashing the replay.
const FirebaseCadenceSchema = z
  .discriminatedUnion("unit", [
    z.object({
      unit: z.enum(["month", "week"]),
      every: z.number(),
      anchorOn: calendarDaySchema,
    }),
    z.object({
      unit: z.literal("twiceMonthly"),
      every: z.literal(1),
      anchorOn: calendarDaySchema,
      secondDay: z.number(),
    }),
  ])
  .refine(
    (cadence: Cadence) => {
      try {
        assertValidCadence(cadence);
        return true;
      } catch {
        return false;
      }
    },
    { error: "Not a cadence a schedule can follow" },
  );

const FirebaseSavingsGoalBillSchema = z.object({
  isFixed: z.literal(true).optional(),
  nextDueOn: calendarDaySchema,
  payingAccountId: z.string().optional(),
  cardId: z.string().optional(),
});

// One payment as the user left it on a day (#1404), kept under its due day and
// the day of the change.
const FirebaseBillPaymentChangeSchema = z.union([
  z.object({ followsBill: z.literal(true) }),
  z.object({
    amount: z.number(),
    date: calendarDaySchema,
    skipped: z
      .object({
        description: z.string(),
        estimated: z.literal(true).optional(),
        isEdited: z.literal(true).optional(),
        notes: z.string().optional(),
      })
      .optional(),
  }),
]);

// A setting added later goes in as an optional field: older entries lack it,
// and the settings in force then are its default.
const FirebaseSavingsGoalSettingsSchema = z.object({
  priority: z.number(),
  // Absent only on a budget with no cap then (#1082).
  targetAmount: z.number().optional(),
  // A budget's monthly amount then; absent means none (#759).
  monthlyAmount: z.number().positive().optional(),
  // A budget's cadence and period amount then (#1291); absent means monthly.
  cadence: FirebaseCadenceSchema.optional(),
  periodAmount: z.number().positive().optional(),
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
    // A budget's cadence and what one period spends (#1291); absent means
    // monthly, by `monthlyAmount`.
    cadence: FirebaseCadenceSchema.optional(),
    periodAmount: z.number().positive().optional(),
    // Present only on a Bill (#1291).
    bill: FirebaseSavingsGoalBillSchema.optional(),
    // Beside `bill`, not in it: an older version of the app drops a field of
    // `bill` it doesn't know when it saves the record, but keeps one here.
    paymentChanges: z
      .record(
        calendarDaySchema,
        z.record(calendarDaySchema, FirebaseBillPaymentChangeSchema),
      )
      .optional(),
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
  // Only a budget can go without a cap, and then it needs a monthly amount,
  // or a cadence with its period amount, to bound what it collects (#1082,
  // #1291). Every goal has a target, then and now.
  .refine(
    (goal) =>
      goal.refills === true
        ? goal.targetAmount !== undefined ||
          goal.monthlyAmount !== undefined ||
          goal.periodAmount !== undefined
        : goal.targetAmount !== undefined &&
          Object.values(goal.priorSettings ?? {}).every(
            (settings) => settings.targetAmount !== undefined,
          ),
    { error: "Only a budget with a monthly amount can have no cap" },
  )
  // A cadence and its period amount go together, on a budget only, in place
  // of a monthly amount, and a Bill is a budget with both (#1291).
  .refine(
    (goal) =>
      (goal.cadence === undefined) === (goal.periodAmount === undefined) &&
      (goal.cadence === undefined || goal.monthlyAmount === undefined) &&
      (goal.cadence === undefined || goal.refills === true) &&
      (goal.bill === undefined || goal.cadence !== undefined) &&
      Object.values(goal.priorSettings ?? {}).every(
        (settings) =>
          (settings.cadence === undefined) ===
            (settings.periodAmount === undefined) &&
          (settings.cadence === undefined ||
            (goal.refills === true && settings.monthlyAmount === undefined)),
      ),
    { error: "A cadence needs a period amount, on a budget" },
  );

export type FirebaseSavingsGoalBill = z.infer<
  typeof FirebaseSavingsGoalBillSchema
>;

export type FirebaseSavingsGoalPurchase = z.infer<
  typeof FirebaseSavingsGoalPurchaseSchema
>;

export type FirebaseBudgetLedgerSavingsGoal = z.infer<
  typeof FirebaseBudgetLedgerSavingsGoalSchema
>;
