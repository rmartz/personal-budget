import type { CalendarDay } from "@/lib/calendar-day";
import {
  calendarDayMonth,
  firstCalendarDayOfMonth,
  formatIsoTimestamp,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  isOneOffDeposit,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import {
  goalArrivingWith,
  goalEarmarkedOn,
  goalHolding,
} from "@/lib/goal-ledger-holders";
import { isLeftBehindOn } from "@/lib/goal-reflow";
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { groupLedgerDays } from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { dueDaysBetween } from "@/lib/schedule";

export interface LedgerEventDay {
  date: CalendarDay;
  /**
   * Deposits less expenses in cents, leaving out those listed apart below:
   * goal purchases, transfers out and in, and earmarked deposits.
   */
  netCents: number;
  /**
   * The goals created (or moved in) this day with a `createdAtTime`, in the
   * order they were created (#1039). They split the day into parts: part
   * `k` is the money recorded after the first `k` of them and before the
   * rest, which take no share of it.
   */
  timedCreations: string[];
  /**
   * `netCents` split into those parts, by each transaction's `createdAt`:
   * one entry per part, so just `[netCents]` on a day with no timed
   * creation.
   */
  netParts: number[];
  /** Goal purchases, each with the part of the day it was recorded in. */
  purchases: { goalId: string; cents: number; part: number }[];
  /**
   * Each goal's funding leaving with it as it moves to another ledger, from
   * the record it leaves behind (`isLeftBehindOn`).
   */
  transfersOut: { goalId: string; cents: number }[];
  /** Deposits that bring a goal's funding along with it. */
  transfersIn: { goalId: string; cents: number; part: number }[];
  /**
   * Deposits earmarked for a goal. One whose goal isn't here is shared as an
   * ordinary deposit, but still never counts toward the deposit rate.
   */
  earmarks: { goalId: string; cents: number; part: number }[];
  /**
   * One-off deposits in cents (`isOneOffDeposit`, #849), starting balances
   * included. They stay in `netCents`, funding goals
   * as any deposit does, but never count toward the deposit rate.
   */
  oneOffCents: number;
  closingGoalIds: string[];
  /**
   * The records goals left behind as they moved away open that day: each
   * left behind that day (`isLeftBehindOn`) with a transfer out.
   */
  leavingGoalIds: string[];
  /** Goals deleted that day, which settle any money they still owe. */
  deletedGoalIds: string[];
}

function closingDays(goal: BudgetLedgerSavingsGoal): CalendarDay[] {
  return [
    // A goal closed and reopened on the same day never gave up its funding.
    ...goal.closedPeriods
      .filter((period) => period.closedAt < period.reopenedAt)
      .map((period) => period.closedAt),
    ...(goal.closedAt !== undefined ? [goal.closedAt] : []),
  ];
}

/**
 * Nets a day's spending against its deposits before any part settles
 * (#1039): each negative part moves into the parts before it, latest first,
 * and what is still negative in the first part then comes out of the parts
 * after it, earliest first. The parts still add up to the day's net, and on
 * a day that nets to zero or more none is left negative, so creating a goal
 * never takes unassigned money below zero; it only changes which goals
 * share what the day has left over.
 */
export function withSpendingNetted(parts: readonly number[]): number[] {
  const netted = [...parts];
  for (let part = netted.length - 1; part > 0; part -= 1) {
    const cents = netted[part] ?? 0;
    if (cents < 0) {
      netted[part - 1] = (netted[part - 1] ?? 0) + cents;
      netted[part] = 0;
    }
  }
  for (let part = 1; part < netted.length && (netted[0] ?? 0) < 0; part += 1) {
    const taken = Math.min(netted[part] ?? 0, -(netted[0] ?? 0));
    netted[part] = (netted[part] ?? 0) - taken;
    netted[0] = (netted[0] ?? 0) + taken;
  }
  return netted;
}

/**
 * The goals created (or moved in) with a `createdAtTime`, by their
 * `createdAt` day, in the order they were created (ties by id, so the
 * replay is deterministic).
 */
function timedCreationsByDay(
  goals: BudgetLedgerSavingsGoal[],
): Map<CalendarDay, { goalId: string; time: string }[]> {
  const byDay = new Map<CalendarDay, { goalId: string; time: string }[]>();
  for (const goal of goals) {
    if (goal.createdAt === undefined || goal.createdAtTime === undefined)
      continue;
    const day = byDay.get(goal.createdAt) ?? [];
    day.push({ goalId: goal.id, time: goal.createdAtTime });
    byDay.set(goal.createdAt, day);
  }
  for (const day of byDay.values())
    day.sort((a, b) =>
      a.time === b.time
        ? a.goalId.localeCompare(b.goalId)
        : a.time < b.time
          ? -1
          : 1,
    );
  return byDay;
}

/**
 * The days a ledger's goal funding can change, in order: days with
 * transactions, goal closings or deletions, goal settings changes, and,
 * with a budget that has a monthly amount, the 1st of every month through
 * `throughMonth` (`computeLedgerGoalFunding` replays them). On the 1st a
 * budget's unspent allowance becomes carry-over, and what passes its
 * carryover cap goes to the goals that day (#1156). A budget with a cadence
 * does the same on the first day of each period through `throughDay`
 * (#1307). The app passes the
 * month of the day transactions have posted by (`withGoalFunding`); without
 * one the month starts stop at the last event day, so a replay of fixed
 * records never depends on the clock.
 */
export function ledgerEventDays(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  throughMonth?: string,
  throughDay?: CalendarDay,
): LedgerEventDay[] {
  const days = new Map<CalendarDay, LedgerEventDay>();
  const dayOf = (date: CalendarDay) => {
    let day = days.get(date);
    if (day === undefined) {
      day = {
        date,
        netCents: 0,
        timedCreations: [],
        netParts: [0],
        purchases: [],
        transfersOut: [],
        transfersIn: [],
        earmarks: [],
        oneOffCents: 0,
        closingGoalIds: [],
        leavingGoalIds: [],
        deletedGoalIds: [],
      };
      days.set(date, day);
    }
    return day;
  };

  const creationTimes = timedCreationsByDay(goals);

  for (const ledgerDay of groupLedgerDays(transactions)) {
    const day = dayOf(ledgerDay.date);
    const creations = creationTimes.get(ledgerDay.date) ?? [];
    day.timedCreations = creations.map((creation) => creation.goalId);
    day.netParts = creations.map(() => 0).concat(0);
    // A transaction recorded at the same moment as a goal comes after it.
    const partOf = (tx: BudgetLedgerTransaction) => {
      const recorded = formatIsoTimestamp(tx.createdAt);
      return creations.filter((creation) => creation.time <= recorded).length;
    };
    for (const tx of ledgerDay.transactions) {
      const link = goalLinkOf(tx);
      const cents = dollarsToWholeCents(tx.amount);
      const part = partOf(tx);
      const counted = () => {
        day.netParts[part] =
          (day.netParts[part] ?? 0) +
          (tx.type === BudgetLedgerTransactionType.Deposit ? cents : -cents);
      };
      if (link === undefined) {
        counted();
        // Only a plain deposit has a kind; it stays in the day's net. A
        // negative one-off amount (only a restored file can hold one) counts
        // as ordinary spending, so it can't raise the day's inflow.
        if (isOneOffDeposit(tx)) day.oneOffCents += Math.max(0, cents);
        continue;
      }
      // A purchase or transfer in that no goal here owns stays in the day's
      // net, as the plain expense or deposit it now is.
      switch (link.kind) {
        case "purchase":
        case "transferOut": {
          const goalId = goalHolding(goals, link.goalId, ledgerDay.date, {
            fromCreation: false,
            unclaimed: false,
          });
          if (goalId === undefined) counted();
          else if (link.kind === "purchase")
            day.purchases.push({ goalId, cents, part });
          else day.transfersOut.push({ goalId, cents });
          break;
        }
        case "transferIn": {
          const goalId = goalArrivingWith(
            goals,
            link.goalId,
            ledgerDay.date,
            link.transferId,
          );
          if (goalId !== undefined)
            day.transfersIn.push({ goalId, cents, part });
          else counted();
          break;
        }
        case "earmark": {
          day.earmarks.push({
            goalId: goalEarmarkedOn(goals, link.goalId, ledgerDay.date),
            cents,
            part,
          });
          break;
        }
      }
    }
    // The ledger's own daily net, with the goal purchases and transfers out
    // added back and the goal transfers in and earmarks taken out: they
    // settle on their own in the replay.
    day.netCents =
      dollarsToWholeCents(ledgerDay.net) +
      day.purchases.reduce((sum, purchase) => sum + purchase.cents, 0) +
      day.transfersOut.reduce((sum, transfer) => sum + transfer.cents, 0) -
      day.transfersIn.reduce((sum, transfer) => sum + transfer.cents, 0) -
      day.earmarks.reduce((sum, earmark) => sum + earmark.cents, 0);
    // The parts add up to the day's net, whole cents and all.
    const counted = day.netParts.reduce((sum, cents) => sum + cents, 0);
    day.netParts[day.netParts.length - 1] =
      (day.netParts.at(-1) ?? 0) + day.netCents - counted;
  }
  for (const goal of goals) {
    for (const date of closingDays(goal))
      dayOf(date).closingGoalIds.push(goal.id);
    const leftOn = goal.deletedAt;
    const leaving = leftOn === undefined ? undefined : days.get(leftOn);
    if (
      leaving !== undefined &&
      isLeftBehindOn(goal, leaving.date) &&
      leaving.transfersOut.some((transfer) => transfer.goalId === goal.id)
    )
      leaving.leavingGoalIds.push(goal.id);
    if (goal.deletedAt !== undefined)
      dayOf(goal.deletedAt).deletedGoalIds.push(goal.id);
    // A lowered target gives back its excess on the day it changed.
    for (const date of Object.keys(goal.priorSettings ?? {})) dayOf(date);
    // A record with an opening amount takes it on the day it was created.
    if (goal.openingAmount !== undefined && goal.createdAt !== undefined)
      dayOf(goal.createdAt);
  }
  // A budget with an allowance notes each month's start (#1156), as does one
  // with a cadence (#1291), whose allowance is worked out from it.
  if (
    goals.some(
      (goal) =>
        goal.refills &&
        (goal.monthlyAmount !== undefined || goal.cadence !== undefined),
    )
  )
    addMonthStarts(days, dayOf, throughMonth);
  addPeriodStarts(goals, days, dayOf, throughDay);
  // A day with no transactions still knows its timed creations, for what
  // it hands out at its start.
  for (const [date, creations] of creationTimes) {
    const day = days.get(date);
    if (day?.timedCreations.length === 0) {
      day.timedCreations = creations.map((creation) => creation.goalId);
      day.netParts = creations.map(() => 0).concat(day.netCents);
    }
  }

  return [...days.values()].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
}

/**
 * Adds the 1st of every month after the first event day's, through
 * `throughMonth` or the last event day's month, whichever is later.
 */
function addMonthStarts(
  days: ReadonlyMap<CalendarDay, LedgerEventDay>,
  dayOf: (date: CalendarDay) => LedgerEventDay,
  throughMonth: string | undefined,
): void {
  const dates = [...days.keys()].sort();
  const first = dates[0];
  const last = dates.at(-1);
  if (first === undefined || last === undefined) return;
  const lastMonth =
    throughMonth === undefined || calendarDayMonth(last) > throughMonth
      ? calendarDayMonth(last)
      : throughMonth;
  for (
    let month = shiftIsoMonth(calendarDayMonth(first), 1);
    month <= lastMonth;
    month = shiftIsoMonth(month, 1)
  )
    dayOf(firstCalendarDayOfMonth(month));
}

/**
 * Adds the first day of every period of each budget with a cadence, never a
 * Bill, from the first event day through `throughDay` or the last event day,
 * whichever is later. Only the cadence in force on a day starts a period.
 */
function addPeriodStarts(
  goals: readonly BudgetLedgerSavingsGoal[],
  days: ReadonlyMap<CalendarDay, LedgerEventDay>,
  dayOf: (date: CalendarDay) => LedgerEventDay,
  throughDay: CalendarDay | undefined,
): void {
  const dates = [...days.keys()].sort();
  const first = dates[0];
  const last = [...dates, throughDay ?? ""].sort().at(-1);
  if (first === undefined || last === undefined) return;
  for (const goal of goals) {
    if (!isBudget(goal) || isBill(goal)) continue;
    const from =
      goal.createdAt !== undefined && goal.createdAt > first
        ? goal.createdAt
        : first;
    for (const { cadence } of [
      goal,
      ...Object.values(goal.priorSettings ?? {}),
    ])
      if (cadence !== undefined)
        for (const day of dueDaysBetween(cadence, from, last))
          if (sameCadence(goalSettingsOn(goal, day).cadence, cadence))
            dayOf(day);
  }
}

/** `of` less the goals among `notYetCreated`, created later that day. */
export function createdGoals<Goal extends { id: string }>(
  of: Goal[],
  notYetCreated: readonly string[],
): Goal[] {
  return notYetCreated.length === 0
    ? of
    : of.filter((goal) => !notYetCreated.includes(goal.id));
}
