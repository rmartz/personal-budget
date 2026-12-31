/**
 * A random life of a Bill through the app's own writes (#1404): its payments
 * written ahead, then edited, moved or skipped, and the Bill itself changed.
 * `bill-rules.ts` builds the stored record by hand, so it can't see a change
 * that a write forgets to record.
 */
import { newBillRecord } from "@/lib/bills/bill-create";
import { editBillIn } from "@/lib/bills/bill-edit";
import { type BillInput, billInputFrom } from "@/lib/bills/bill-input";
import { duePaymentWrites } from "@/lib/bills/due-payments";
import { paymentEditIn } from "@/lib/bills/payment-edit";
import { skipPaymentIn } from "@/lib/bills/payment-records";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  addDays,
  type Random,
  randomFrom,
} from "@/lib/goal-ledger-funding-tests/random-histories";
import type { Cadence } from "@/lib/schedule";
import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn, withPathWrites } from "@/lib/user-data-paths";

const LEDGER = "ledger-1";
const STARTS = "2026-12-01";

/** The Bill and its Ledger's transactions at one moment. */
export interface Saved {
  bill: BudgetLedgerSavingsGoal;
  transactions: BudgetLedgerTransaction[];
}

/** One change the user made on `day`, which had no other. */
export interface SavedChange {
  after: Saved;
  before: Saved;
  day: CalendarDay;
  /** The Bill as entered, or the payment changed. */
  edited: { input: BillInput } | { payment: BudgetLedgerTransaction };
  what: string;
}

function read(
  data: StoredUserData,
  deposits: readonly BudgetLedgerTransaction[],
): Saved {
  return {
    bill: firebaseToBudgetLedgerSavingsGoal(
      "bill",
      LEDGER,
      data.budgetLedgerSavingsGoals?.[LEDGER]?.["bill"],
    ),
    transactions: [
      ...deposits,
      ...ledgerTransactionsIn(data, LEDGER).transactions,
    ],
  };
}

/** `data` with the payments the server writes on `day`. */
function withDuePayments(
  data: StoredUserData,
  day: CalendarDay,
): StoredUserData {
  const { ids, transactions } = ledgerTransactionsIn(data, LEDGER);
  return withPathWrites(
    data,
    duePaymentWrites(
      [read(data, []).bill],
      new Map([[LEDGER, transactions]]),
      new Map([[LEDGER, ids]]),
      day,
      new Date(`${day}T12:00:00.000Z`),
    ),
  );
}

const cadenceFrom = (anchorOn: CalendarDay, random: Random): Cadence =>
  random.chance(0.3)
    ? { anchorOn, every: random.int(1, 2), unit: "week" }
    : { anchorOn, every: random.pick([1, 1, 3]), unit: "month" };

/** What the user does to `payment` or the Bill on `day`. */
function change(
  data: StoredUserData,
  day: CalendarDay,
  random: Random,
): Pick<SavedChange, "edited" | "what"> & { data: StoredUserData } {
  const { bill, transactions } = read(data, []);
  const amount = random.int(2, 15) * 100;
  const payment = transactions[random.int(0, transactions.length - 1)];
  const input = billInputFrom(bill);
  if (input === undefined) throw new Error("Not a Bill");
  if (payment === undefined || random.chance(0.35)) {
    const isNewSchedule = random.chance(0.4);
    const entered = {
      ...input,
      periodAmount: amount,
      ...(isNewSchedule
        ? { cadence: cadenceFrom(addDays(day, random.int(1, 40)), random) }
        : {}),
    };
    return {
      data: editBillIn(data, LEDGER, "bill", entered, day) ?? data,
      edited: { input: entered },
      what: isNewSchedule ? "reschedule" : "edit Bill",
    };
  }
  if (random.chance(0.35))
    return {
      data: skipPaymentIn(data, payment, day),
      edited: { payment },
      what: "skip",
    };
  // One made early can be put back on its due day.
  if (payment.date <= day && (payment.billDueOn ?? day) > day)
    return {
      data:
        paymentEditIn(data, payment, { date: payment.billDueOn }, day) ?? data,
      edited: { payment },
      what: "put back",
    };
  // Any other one made already changes past days.
  if (payment.date <= day) return { data, edited: { payment }, what: "none" };
  const isMoved = random.chance(0.4);
  return {
    data:
      paymentEditIn(
        data,
        payment,
        isMoved
          ? { date: addDays(day, random.chance(0.3) ? 1 : random.int(1, 60)) }
          : { amount, estimated: null },
        day,
      ) ?? data,
    edited: { payment },
    what: isMoved ? "move" : "edit payment",
  };
}

/** The changes `seed` makes to a Bill, a few days apart. */
export function randomSavedChanges(seed: number): SavedChange[] {
  const random = randomFrom(seed);
  const input: BillInput = {
    cadence: cadenceFrom(addDays(STARTS, random.int(0, 40)), random),
    isFixed: random.chance(0.5),
    name: "Bill",
    periodAmount: random.int(2, 15) * 100,
  };
  const bill: BudgetLedgerSavingsGoal = {
    ...newBillRecord({ ...input, setAside: 0 }, STARTS),
    closedPeriods: [],
    createdAt: STARTS,
    id: "bill",
    ledgerId: LEDGER,
    priority: 1,
  };
  let data: StoredUserData = {
    budgetLedgerSavingsGoals: {
      [LEDGER]: { bill: budgetLedgerSavingsGoalToFirebase(bill) },
    },
    budgetLedgerTransactions: {},
  };
  const deposits: BudgetLedgerTransaction[] = [];
  const changes: SavedChange[] = [];
  let day = STARTS;
  for (let step = 0; step < 7; step += 1) {
    day = addDays(day, random.int(1, 14));
    if (random.chance(0.6))
      deposits.push(makeDeposit(addDays(day, -1), random.int(1, 40) * 100));
    data = withDuePayments(data, day);
    const before = read(data, deposits);
    const { data: changed, edited, what } = change(data, day, random);
    data = withDuePayments(changed, day);
    changes.push({ after: read(data, deposits), before, day, edited, what });
  }
  return changes;
}
