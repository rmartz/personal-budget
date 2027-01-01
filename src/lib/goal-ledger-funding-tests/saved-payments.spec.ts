import { describe, expect, it } from "vitest";

import { projectedFromAfterEdit } from "@/lib/bills/edit-projection";
import { isPaymentOf } from "@/lib/bills/payment-of";
import {
  calendarDayMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import { billOn } from "@/lib/goal-ledger-funding-tests/bill-fixtures";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  randomSavedChanges,
  type SavedChange,
} from "@/lib/goal-ledger-funding-tests/saved-payments";
import { nextDueDay } from "@/lib/schedule";

const LIVES = 400;
const AMPLE = 100_000;
const CENT = 0.005;
const TIMEOUT_MS = 30_000;

const holds = ({ day }: SavedChange, saved: SavedChange["after"]) =>
  billOn(day, saved.bill, saved.transactions).holds;

/** A varying Bill's payment gives the Bill its amount, a change of its own. */
const changesBill = ({ after, before }: SavedChange) =>
  after.bill.periodAmount !== before.bill.periodAmount;

type Rule = (change: SavedChange) => string | undefined;

const RULES: Record<string, Rule> = {
  "covers every payment written through next month": ({ after, day }) => {
    const { bill, transactions } = after;
    const through = lastCalendarDayOfIsoMonth(
      shiftIsoMonth(calendarDayMonth(day), 1),
    );
    const toPay = transactions
      .filter(
        (tx) => isPaymentOf(tx, bill.id) && tx.date > day && tx.date <= through,
      )
      .reduce((sum, { amount }) => sum + amount, 0);
    const held = billOn(day, bill, [
      ...transactions,
      makeDeposit(day, AMPLE),
    ]).holds;
    return held >= toPay - CENT
      ? undefined
      : `holds ${String(held)} of ${String(toPay)}`;
  },

  "shows the hint its row shows once saved": ({
    after,
    before,
    day,
    edited,
  }) => {
    // One due today is written on saving, so the row counts it as made.
    if (!("input" in edited) || nextDueDay(edited.input.cadence, day) === day)
      return undefined;
    const { facts } = billOn(day, before.bill, before.transactions);
    const row = billOn(day, after.bill, after.transactions).facts;
    const hint = projectedFromAfterEdit(before.bill, facts, edited.input, day);
    const shown = JSON.stringify([
      row.projectedFromAmount,
      row.projectedChangesCents,
    ]);
    const hinted = JSON.stringify([
      hint.projectedFromAmount,
      hint.projectedChangesCents,
    ]);
    return hinted === shown ? undefined : `hint ${hinted}, row ${shown}`;
  },

  "moves nothing for a payment raised or moved": (change) => {
    if (!("payment" in change.edited) || changesBill(change)) return undefined;
    const { amount, date, id } = change.edited.payment;
    const now = change.after.transactions.find((tx) => tx.id === id);
    // On the 1st it may keep what an old cap would have released that day.
    if (
      now === undefined ||
      now.amount < amount ||
      date <= change.day ||
      change.day.endsWith("-01")
    )
      return undefined;
    const [was, is] = [
      holds(change, change.before),
      holds(change, change.after),
    ];
    return Math.abs(was - is) < CENT
      ? undefined
      : `held ${String(was)}, holds ${String(is)}`;
  },

  "gives back at most what a skipped or lowered payment saves": (change) => {
    if (!("payment" in change.edited) || changesBill(change)) return undefined;
    const { amount, date, id } = change.edited.payment;
    const now = change.after.transactions.find((tx) => tx.id === id);
    const saves = Math.max(0, amount - (now?.amount ?? 0));
    // Removing one already made changes past days too, as for any transaction.
    if (date <= change.day) return undefined;
    const was = holds(change, change.before);
    const is = holds(change, change.after);
    return is >= was - saves - CENT
      ? undefined
      : `held ${String(was)}, holds ${String(is)}`;
  },
};

describe("a Bill's payments changed through the app's own writes (#1404)", () => {
  it.each(Object.entries(RULES))(
    "%s",
    (_, rule) => {
      const broken = Array.from(
        { length: LIVES },
        (__, index) => index + 1,
      ).flatMap((seed) =>
        randomSavedChanges(seed).flatMap((change, step) => {
          const why = rule(change);
          return why === undefined
            ? []
            : [`${String(seed)}/${String(step)} ${change.what}: ${why}`];
        }),
      );
      expect(broken).toEqual([]);
    },
    TIMEOUT_MS,
  );
});
