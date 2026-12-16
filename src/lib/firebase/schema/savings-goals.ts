import { z } from "zod";

import { type CalendarDay, calendarDaySchema } from "@/lib/calendar-day";

/**
 * How a goal is paid for: a single-purchase goal closes when its purchase is
 * recorded; a multi-purchase goal stays open until the user closes it.
 */
export const SAVINGS_GOAL_KINDS = ["multi", "single"] as const;
export type SavingsGoalKind = (typeof SAVINGS_GOAL_KINDS)[number];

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
  targetAmount: z.number(),
});

// A goal's funding is derived from its ledger (`computeLedgerGoalFunding`), so
// it is not stored. A `fundedAmount` saved before that is ignored.
const FirebaseBudgetLedgerSavingsGoalSchema = z.object({
  name: z.string(),
  targetAmount: z.number(),
  priority: z.number(),
  // Absent on goals saved before it existed; see `isGoalOpenOn`.
  createdAt: calendarDaySchema.optional(),
  purchases: z.record(z.string(), FirebaseSavingsGoalPurchaseSchema).optional(),
  // Absent on goals saved before kinds existed; see the converter.
  kind: z.enum(SAVINGS_GOAL_KINDS).optional(),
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
  // Keyed by the calendar day each change took effect; see `goalSettingsOn`.
  priorSettings: z
    .record(calendarDaySchema, FirebaseSavingsGoalSettingsSchema)
    .optional(),
});

export type FirebaseSavingsGoalPurchase = z.infer<
  typeof FirebaseSavingsGoalPurchaseSchema
>;

export type FirebaseBudgetLedgerSavingsGoal = z.infer<
  typeof FirebaseBudgetLedgerSavingsGoalSchema
>;

/** Money spent on a goal: one piece of paying for it. */
export interface SavingsGoalPurchase {
  id: string;
  amount: number;
  /** The calendar day of the purchase, as `YYYY-MM-DD`. */
  date: string;
  /** The ledger expense that recorded the purchase, when there is one. */
  transactionId?: string;
}

/** A stretch of days a goal was closed before it was reopened. */
export interface SavingsGoalClosedPeriod {
  /** The calendar day it closed. */
  closedAt: CalendarDay;
  /** The calendar day it reopened: it is open again from this day. */
  reopenedAt: CalendarDay;
}

/** The settings that steer a goal's funding. */
export interface SavingsGoalSettings {
  priority: number;
  targetAmount: number;
}

/**
 * A savings goal as stored. Its funding is not stored: it is derived by
 * replaying its ledger (see `FundedSavingsGoal`).
 */
export interface BudgetLedgerSavingsGoal {
  id: string;
  ledgerId: string;
  name: string;
  targetAmount: number;
  priority: number;
  /**
   * The calendar day the goal was created (or moved to this ledger). It takes
   * funding only from that day on. Absent on goals saved before it existed,
   * which count as open from the ledger's start.
   */
  createdAt?: CalendarDay;
  /**
   * The settings in force before each change, keyed by the calendar day the
   * change took effect: a change applies only from its day on (see
   * `goalSettingsOn`). Absent until the goal's settings first change.
   */
  priorSettings?: Record<CalendarDay, SavingsGoalSettings>;
  /** Earlier closings that were reopened, oldest first. */
  closedPeriods: SavingsGoalClosedPeriod[];
  /** Purchases made towards the goal, oldest first. */
  purchases: SavingsGoalPurchase[];
  kind: SavingsGoalKind;
  /**
   * The calendar day the goal closed, as `YYYY-MM-DD`; absent while it is
   * open. A closed goal keeps its purchases but takes no part in funding, and
   * its `priority` is no longer meaningful.
   */
  closedAt?: string;
  /**
   * The calendar day the goal was deleted. A deleted goal is kept, closed and
   * hidden from every read the app shows, so the funding it held before that
   * day stays as it was (see `isGoalDeleted`).
   */
  deletedAt?: CalendarDay;
  /**
   * On the record a goal leaves behind when it moves to another ledger: the
   * goal's own id, which this ledger's transactions from before the move
   * still name. Between its `createdAt` and `deletedAt`, those transactions
   * belong to this record (`ledgerEventDays`).
   */
  movedGoalId?: string;
}

/**
 * A goal with its funding, derived by replaying its ledger
 * (`computeLedgerGoalFunding`).
 */
export interface FundedSavingsGoal extends BudgetLedgerSavingsGoal {
  /**
   * Everything set aside for the goal so far, including what has since been
   * spent on it. Never less than its purchases: a purchase beyond the goal's
   * funding is paid from the ledger's unassigned money, which raises it. See
   * `computeGoalProgress` for the derived figures.
   */
  fundedAmount: number;
}

/** Whether the goal was deleted: kept only for its ledger's history. */
export function isGoalDeleted(
  goal: Pick<BudgetLedgerSavingsGoal, "deletedAt">,
) {
  return goal.deletedAt !== undefined;
}

/** Whether the goal is still open: taking funding and purchases. */
export function isGoalOpen(goal: Pick<BudgetLedgerSavingsGoal, "closedAt">) {
  return goal.closedAt === undefined;
}

export function savingsGoalPurchaseToFirebase(
  purchase: Omit<SavingsGoalPurchase, "id">,
): FirebaseSavingsGoalPurchase {
  return {
    amount: purchase.amount,
    date: purchase.date,
    ...(purchase.transactionId !== undefined
      ? { transactionId: purchase.transactionId }
      : {}),
  };
}

export function budgetLedgerSavingsGoalToFirebase(
  goal: Omit<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
): FirebaseBudgetLedgerSavingsGoal {
  return {
    name: goal.name,
    targetAmount: goal.targetAmount,
    priority: goal.priority,
    kind: goal.kind,
    ...(goal.createdAt !== undefined ? { createdAt: goal.createdAt } : {}),
    ...(goal.closedAt !== undefined ? { closedAt: goal.closedAt } : {}),
    ...(goal.deletedAt !== undefined ? { deletedAt: goal.deletedAt } : {}),
    ...(goal.movedGoalId !== undefined
      ? { movedGoalId: goal.movedGoalId }
      : {}),
    ...(goal.closedPeriods.length > 0
      ? {
          closedPeriods: Object.fromEntries(
            goal.closedPeriods.map((period) => [period.closedAt, period]),
          ),
        }
      : {}),
    ...(goal.priorSettings !== undefined &&
    Object.keys(goal.priorSettings).length > 0
      ? { priorSettings: goal.priorSettings }
      : {}),
    ...(goal.purchases.length > 0
      ? {
          purchases: Object.fromEntries(
            goal.purchases.map(({ id, ...purchase }) => [
              id,
              savingsGoalPurchaseToFirebase(purchase),
            ]),
          ),
        }
      : {}),
  };
}

export function firebaseToBudgetLedgerSavingsGoal(
  id: string,
  ledgerId: string,
  data: unknown,
): BudgetLedgerSavingsGoal {
  const parsed = FirebaseBudgetLedgerSavingsGoalSchema.parse(data);
  return {
    id,
    ledgerId,
    name: parsed.name,
    targetAmount: parsed.targetAmount,
    priority: parsed.priority,
    ...(parsed.createdAt !== undefined ? { createdAt: parsed.createdAt } : {}),
    // A goal saved before kinds existed stayed open across purchases, so one
    // with purchases reads as multi-purchase.
    kind:
      parsed.kind ??
      (Object.keys(parsed.purchases ?? {}).length > 0 ? "multi" : "single"),
    ...(parsed.closedAt !== undefined ? { closedAt: parsed.closedAt } : {}),
    ...(parsed.deletedAt !== undefined ? { deletedAt: parsed.deletedAt } : {}),
    ...(parsed.movedGoalId !== undefined
      ? { movedGoalId: parsed.movedGoalId }
      : {}),
    closedPeriods: Object.values(parsed.closedPeriods ?? {}).sort((a, b) =>
      a.closedAt.localeCompare(b.closedAt),
    ),
    ...(parsed.priorSettings !== undefined
      ? { priorSettings: parsed.priorSettings }
      : {}),
    purchases: Object.entries(parsed.purchases ?? {})
      .map(([purchaseId, purchase]) => ({
        id: purchaseId,
        amount: purchase.amount,
        date: purchase.date,
        ...(purchase.transactionId !== undefined
          ? { transactionId: purchase.transactionId }
          : {}),
      }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
  };
}
