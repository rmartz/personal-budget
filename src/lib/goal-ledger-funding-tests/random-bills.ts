/**
 * Random histories of a Bill, for the rules in `bill-rules.ts`. Seeded, so a
 * failure repeats.
 */
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  editBill,
  makeBill,
  payBill,
} from "@/lib/goal-ledger-funding-tests/bill-fixtures";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  addDays,
  type Random,
  randomFrom,
} from "@/lib/goal-ledger-funding-tests/random-histories";
import { type Cadence, capCents, dueDaysBetween } from "@/lib/schedule";

const CREATED = "2026-12-03";

export const BILL_REPEATS = ["months", "weeks", "2 a month"] as const;
export type BillRepeats = (typeof BILL_REPEATS)[number];

/** A Bill's past through `today`, when its amount changes next. */
export interface BillHistory {
  bill: BudgetLedgerSavingsGoal;
  /** A lower amount to change to. */
  lower: number;
  /** Payments due by `today` but moved to a later day. */
  moved: BudgetLedgerTransaction[];
  seed: number;
  today: CalendarDay;
  transactions: BudgetLedgerTransaction[];
}

function cadenceFrom(repeats: BillRepeats, random: Random): Cadence {
  const anchorOn = addDays(CREATED, random.int(-40, 40));
  if (repeats === "months")
    return { anchorOn, every: random.pick([1, 3, 6, 12]), unit: "month" };
  if (repeats === "weeks")
    return { anchorOn, every: random.int(1, 4), unit: "week" };
  return {
    anchorOn: addDays("2026-10-01", random.int(0, 12)),
    every: 1,
    secondDay: random.int(14, 27),
    unit: "twiceMonthly",
  };
}

/** The payments of `bill` for its due days in a range not paid yet. */
function unpaid(
  bill: BudgetLedgerSavingsGoal,
  transactions: readonly BudgetLedgerTransaction[],
  from: CalendarDay,
  to: CalendarDay,
): CalendarDay[] {
  if (bill.cadence === undefined || to < from) return [];
  return dueDaysBetween(bill.cadence, from, to).filter(
    (day) => !transactions.some(({ billDueOn }) => billDueOn === day),
  );
}

/** What `bill` still has to pay after `today`, this month and next month. */
export function stillToPay(
  bill: BudgetLedgerSavingsGoal,
  transactions: readonly BudgetLedgerTransaction[],
  today: CalendarDay,
) {
  const month = calendarDayMonth(today);
  const next = shiftIsoMonth(month, 1);
  const cost = (from: CalendarDay, to: CalendarDay) =>
    unpaid(bill, transactions, from, to).length * (bill.periodAmount ?? 0);
  return {
    nextMonth: cost(
      firstCalendarDayOfMonth(next),
      lastCalendarDayOfIsoMonth(next),
    ),
    thisMonth: cost(addDays(today, 1), lastCalendarDayOfIsoMonth(month)),
  };
}

/**
 * The history `seed` gives a Bill that first repeats in `repeats`: some
 * payments skipped, changed by hand or moved to a later day, and up to two
 * changes of its amount or schedule. What it opens with is within every cap
 * it can have.
 */
export function randomBillHistory(
  repeats: BillRepeats,
  seed: number,
): BillHistory {
  const random = randomFrom(seed);
  const { chance, int } = random;
  const amount = () => int(3, 40) * 10;
  const cadence = cadenceFrom(repeats, random);
  const periodAmount = amount();
  let bill = makeBill({
    cadence,
    createdAt: CREATED,
    periodAmount,
    ...(chance(0.4)
      ? {
          openingAmount: Math.floor(
            (capCents(cadence, periodAmount * 100) * int(1, 10)) / 1000,
          ),
        }
      : {}),
  });
  const today = addDays(CREATED, int(3, 130));
  let transactions: BudgetLedgerTransaction[] = [
    makeDeposit(addDays(CREATED, -1), chance(0.5) ? 300 : 5300),
  ];
  const payThrough = (from: CalendarDay, to: CalendarDay) => {
    const due = bill.periodAmount ?? 0;
    for (const day of unpaid(bill, transactions, from, to))
      if (chance(0.1))
        transactions.push({
          ...payBill(day, due),
          date: addDays(day, int(1, 8)),
        });
      else if (!chance(0.1))
        transactions.push(
          payBill(day, chance(0.2) ? due + int(-2, 4) * 5 : due),
        );
  };
  let from: CalendarDay = CREATED;
  const changes = [int(1, 120), int(1, 120)]
    .map((days) => addDays(CREATED, days))
    .filter((day) => day < today && chance(0.6))
    .sort();
  for (const day of changes) {
    payThrough(from, day);
    const isRescheduled = chance(0.4);
    bill = editBill(bill, day, {
      periodAmount: amount(),
      ...(isRescheduled ? { cadence: cadenceFrom(repeats, random) } : {}),
    });
    // A new schedule deletes the payments after it.
    if (isRescheduled)
      transactions = transactions.filter(
        ({ billDueOn, date }) => billDueOn === undefined || date <= day,
      );
    from = day;
  }
  payThrough(from, today);
  for (let left = int(0, 5); left > 0; left -= 1)
    transactions.push(
      makeDeposit(addDays(CREATED, int(0, 130)), int(1, 20) * 50),
    );
  return {
    bill,
    lower: Math.max(
      10,
      Math.round((bill.periodAmount ?? 0) * random.pick([0.1, 0.5, 0.9])),
    ),
    moved: transactions.filter(
      ({ billDueOn, date }) => billDueOn !== undefined && date > today,
    ),
    seed,
    today,
    transactions: transactions.filter(({ date }) => date <= today),
  };
}
