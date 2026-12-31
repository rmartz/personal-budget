/**
 * The smoothed monthly allowance of a Bill (#1291, design section 4a), as the
 * ledger replay collects it, and where each record stands in the funding
 * order. The arithmetic is `src/lib/schedule`'s (docs/schedule.md); this
 * module only feeds it what the replay holds. A Budget with a cadence follows
 * its periods instead (`period-money.ts`).
 */
import { monthNeed } from "@/lib/budgets/bill-need";
import { NO_PAYMENTS, type PaidDueDay } from "@/lib/budgets/bill-payments";
import { cadenceOn } from "@/lib/budgets/bill-schedule";
import type { CollectedCents } from "@/lib/budgets/budget-allowance";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import { capCents, type MonthChanges, projectFunding } from "@/lib/schedule";

/** What a Bill collects for one month and the next. */
export interface CadenceAllowance {
  /** Its allowance for the month: the section 4a rule, capped. */
  now: number;
  /** Its projected allowance for the next month, collected ahead. */
  ahead: number;
}

/** Each Bill's last allowance, with what it was worked out from. */
export type AllowanceMemo = Map<
  string,
  { allowance: CadenceAllowance; from: string }
>;

/**
 * A Bill's derived cap on `date` (section 4a), in cents: the most it may hold
 * at the start of a month, after its allowance. Undefined without a cadence.
 */
export function cadenceCapCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): number | undefined {
  const inForce = cadenceOn(goal, date);
  return inForce === undefined
    ? undefined
    : capCents(inForce.cadence, inForce.periodCents);
}

/**
 * What a Bill may hold on `date` beyond its cap, in cents, for payments not
 * made yet that its schedule doesn't cost (`monthNeed`). One made on `date`
 * is, once the replay has spent it (`spentOn`): until then its money stays.
 * 0 for any other record.
 */
export function beyondCapCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  { paid, spentOn }: Pick<CollectedCents["bills"], "paid" | "spentOn">,
): number {
  const inForce = isBill(goal) ? cadenceOn(goal, date) : undefined;
  if (inForce === undefined) return 0;
  const payments = paid.get(goal.id) ?? NO_PAYMENTS;
  const isDaySettled =
    spentOn.get(goal.id) === date ||
    !payments.some((payment) => payment.date === date);
  return monthNeed(goal, inForce, payments, date, isDaySettled).beyondCapCents;
}

/** What a Bill's projection starts from (`projectFunding`), in cents. */
export interface ProjectionStart {
  /** What each month costs beyond the schedule (`MonthNeed.changes`). */
  changes: MonthChanges;
  /**
   * What it held when the month began, plus what the month costs less than
   * its schedule says.
   */
  held: number;
}

/** `changes` as the row facts carry them: absent when there are none. */
export function changesOf({ changes }: ProjectionStart): {
  projectedChangesCents?: MonthChanges;
} {
  return changes.length === 0 ? {} : { projectedChangesCents: changes };
}

/** Where a Bill's projection for the month of `date` starts (`monthNeed`). */
export function projectionStart(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  paid: readonly PaidDueDay[],
  heldBefore: number,
): ProjectionStart {
  const inForce = cadenceOn(goal, date);
  if (inForce === undefined) return { changes: [], held: heldBefore };
  const { changes, offScheduleCents } = monthNeed(goal, inForce, paid, date);
  return { changes, held: heldBefore + offScheduleCents };
}

/**
 * What a Bill collects for the month of `date` and for the next, in cents, or
 * undefined for any other record. Both come from what it held when the month
 * began, before any of its allowance (`heldBefore`), so deposits during the
 * month never change them. `memo` keeps the last, since a month has many
 * deposits.
 */
export function cadenceAllowance(
  memo: AllowanceMemo,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  paid: readonly PaidDueDay[],
  heldBefore: number,
): CadenceAllowance | undefined {
  const inForce = isBill(goal) ? cadenceOn(goal, date) : undefined;
  if (inForce === undefined) return undefined;
  const month = calendarDayMonth(date);
  const { changes, held } = projectionStart(goal, date, paid, heldBefore);
  const from = JSON.stringify([month, held, inForce, changes]);
  const kept = memo.get(goal.id);
  if (kept?.from === from) return kept.allowance;
  const [thisMonth, nextMonth] = projectFunding(
    inForce.cadence,
    inForce.periodCents,
    held,
    month,
    2,
    changes,
  );
  const allowance = {
    ahead: nextMonth?.allowanceCents ?? 0,
    now: thisMonth?.allowanceCents ?? 0,
  };
  memo.set(goal.id, { allowance, from });
  return allowance;
}

/**
 * Where a budget stands in a collection pass's order (design section 1):
 * 0 for a Bill with a payment due in the month the pass collects for, 1 for
 * any other budget, 2 for a Bill with none then (a due day passed over, as
 * `duePaymentWrites` does, isn't one). Priority orders each tier.
 */
export function fundingTier(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  pass: "ahead" | "now",
  paid: readonly PaidDueDay[],
): number {
  const inForce = isBill(goal) ? cadenceOn(goal, date) : undefined;
  if (inForce === undefined) return 1;
  const need = monthNeed(goal, inForce, paid, date);
  return (pass === "now" ? need.count : need.nextCount) > 0 ? 0 : 2;
}
