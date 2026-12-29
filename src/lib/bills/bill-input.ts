/**
 * What the user enters for a Bill (#1291), and the pieces its create and
 * edit share: the stored `bill` part, and applying `duePaymentWrites`' paths
 * to the user's data inside one transaction.
 */
import type { CalendarDay } from "@/lib/dates";
import {
  type BudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import type {
  BudgetLedgerSavingsGoal,
  SavingsGoalBill,
} from "@/lib/firebase/schema/savings-goals";
import type { Cadence } from "@/lib/schedule";
import type { StoredUserData } from "@/lib/user-data";

/** What the Bill dialog saves. */
export interface BillInput {
  name: string;
  /** What one payment is expected to be. */
  periodAmount: number;
  /** The amount is the same every time, so a payment is never estimated. */
  isFixed: boolean;
  /** How often it falls due, anchored on its first due day. */
  cadence: Cadence;
  /** The Everyday account that pays it; never set with `cardId`. */
  payingAccountId?: string;
  /** The credit card it is charged to; never set with `payingAccountId`. */
  cardId?: string;
}

/** A new Bill: its input and what it starts with from free money (#1068). */
export interface NewBillInput extends BillInput {
  /** "Already set aside" (design section 1a): $0 for none. */
  setAside: number;
}

/** The stored `bill` part for `input`, due next on `nextDueOn`. */
export function billPartOf(
  input: BillInput,
  nextDueOn: CalendarDay,
): SavingsGoalBill {
  return {
    nextDueOn,
    ...(input.isFixed ? { isFixed: true } : {}),
    ...(input.cardId !== undefined
      ? { cardId: input.cardId }
      : input.payingAccountId !== undefined
        ? { payingAccountId: input.payingAccountId }
        : {}),
  };
}

/** One ledger's stored transactions, read, and every key stored there. */
export function ledgerTransactionsIn(data: StoredUserData, ledgerId: string) {
  const path = `budgetLedgerTransactions/${ledgerId}`;
  const stored = data.budgetLedgerTransactions?.[ledgerId] ?? {};
  return {
    ids: new Set(Object.keys(stored)),
    stored,
    transactions: parseCollection(path, stored, (id, entry) =>
      firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
    ),
  };
}

/**
 * `data` with each of `writes` applied: a path relative to the user's data,
 * `/`-separated, set to its value, or removed for `null`. Each object on a
 * path is copied, never changed in place, so `data` is left as it was.
 */
export function withPathWrites(
  data: StoredUserData,
  writes: Record<string, unknown>,
): StoredUserData {
  let result: Record<string, unknown> = data;
  for (const [path, value] of Object.entries(writes)) {
    result = withPathWrite(result, path.split("/"), value);
  }
  return result;
}

function withPathWrite(
  node: Record<string, unknown>,
  [key, ...rest]: string[],
  value: unknown,
): Record<string, unknown> {
  if (key === undefined) return node;
  if (rest.length === 0) {
    return value === null
      ? Object.fromEntries(Object.entries(node).filter(([k]) => k !== key))
      : { ...node, [key]: value };
  }
  const copy = { ...node };
  const child = node[key];
  copy[key] = withPathWrite(
    typeof child === "object" && child !== null
      ? (child as Record<string, unknown>)
      : {},
    rest,
    value,
  );
  return copy;
}

/**
 * What the Bill dialog edits for a stored Bill, or undefined for a record
 * that isn't one.
 */
export function billInputFrom(
  goal: Pick<
    BudgetLedgerSavingsGoal,
    "bill" | "cadence" | "name" | "periodAmount"
  >,
): BillInput | undefined {
  const { bill, cadence, periodAmount } = goal;
  if (bill === undefined || cadence === undefined || periodAmount === undefined)
    return undefined;
  return {
    cadence,
    isFixed: bill.isFixed === true,
    name: goal.name,
    periodAmount,
    ...(bill.cardId !== undefined ? { cardId: bill.cardId } : {}),
    ...(bill.payingAccountId !== undefined
      ? { payingAccountId: bill.payingAccountId }
      : {}),
  };
}

/**
 * What a varying Bill becomes when its payment `tx` is edited to `amount`
 * (design section 2): the new actual is its amount from then on, so later
 * payments start from it. Undefined when nothing about the Bill changes: a
 * fixed Bill, an unchanged amount, or a transaction that isn't its payment.
 */
export function billInputAfterPaymentEdit(
  bill: BudgetLedgerSavingsGoal,
  tx: Pick<BudgetLedgerTransaction, "amount" | "billDueOn" | "goalId">,
  amount: number,
): BillInput | undefined {
  const input = billInputFrom(bill);
  return input === undefined ||
    input.isFixed ||
    tx.billDueOn === undefined ||
    tx.goalId !== bill.id ||
    amount === tx.amount ||
    amount === input.periodAmount
    ? undefined
    : { ...input, periodAmount: amount };
}
