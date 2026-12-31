/**
 * The smoothed monthly allowance of a Bill (#1291, design section 4a), as the
 * ledger replay collects it, and where each record stands in the funding
 * order. The arithmetic is `src/lib/schedule`'s (docs/schedule.md); this
 * module only feeds it what the replay holds. A Budget with a cadence follows
 * its periods instead (`period-money.ts`).
 */
import { cadenceOn, monthNeed, type PaidDueDay } from "@/lib/budgets/bill-need";
import {
  type CalendarDay,
  calendarDayMonth,
  isoMonthsBetween,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { capCents, periodCountIn, projectFunding } from "@/lib/schedule";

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
 * What a Bill's projection for the month of `date` starts from, in cents:
 * what it held when the month began, plus what the month costs less than its
 * schedule says (`monthNeed`).
 */
export function projectedFromCents(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  paid: readonly PaidDueDay[],
  heldBefore: number,
): number {
  const inForce = cadenceOn(goal, date);
  return inForce === undefined
    ? heldBefore
    : heldBefore + monthNeed(goal, inForce, paid, date).offScheduleCents;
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
  const held = projectedFromCents(goal, date, paid, heldBefore);
  const from = JSON.stringify([month, held, inForce]);
  const kept = memo.get(goal.id);
  if (kept?.from === from) return kept.allowance;
  const [thisMonth, nextMonth] = projectFunding(
    inForce.cadence,
    inForce.periodCents,
    held,
    month,
    2,
  );
  const allowance = {
    ahead: nextMonth?.allowanceCents ?? 0,
    now: thisMonth?.allowanceCents ?? 0,
  };
  memo.set(goal.id, { allowance, from });
  return allowance;
}

/**
 * How much of `heldBefore`, what a Bill held when the month of `date` began,
 * it keeps once lowered on `date` (#1376), in cents: at most what it would
 * have held if it had always had the settings in force, with every month's
 * allowance collected. What this month's payments cost beyond the new
 * schedule stays too, since money spent is never given back. What it opened
 * with counts as it was entered.
 */
export function heldOnceLowered(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  paid: readonly PaidDueDay[],
  heldBefore: number,
): number {
  const inForce = cadenceOn(goal, date);
  if (inForce === undefined || goal.createdAt === undefined) return heldBefore;
  const { cadence, periodCents } = inForce;
  const createdMonth = calendarDayMonth(goal.createdAt);
  const opened = Math.min(
    dollarsToWholeCents(goal.openingAmount ?? 0),
    capCents(cadence, periodCents),
  );
  const months = isoMonthsBetween(createdMonth, calendarDayMonth(date));
  const always =
    months <= 0
      ? opened
      : (projectFunding(
          cadence,
          periodCents,
          opened +
            monthNeed(
              { ...goal, priorSettings: undefined },
              inForce,
              [],
              goal.createdAt,
            ).passedOverCents,
          createdMonth,
          months,
        ).at(-1)?.carriedCents ?? 0);
  const need = monthNeed(goal, inForce, paid, date);
  return Math.min(
    heldBefore,
    Math.max(0, always + need.passedOverCents - need.offScheduleCents),
  );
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
  const due =
    pass === "now"
      ? monthNeed(goal, inForce, paid, date).count
      : periodCountIn(
          inForce.cadence,
          shiftIsoMonth(calendarDayMonth(date), 1),
        );
  return due > 0 ? 0 : 2;
}
