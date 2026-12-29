/**
 * What the user enters for a Bill (#1291), and the stored `bill` part its
 * create and edit share.
 */
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  BudgetLedgerSavingsGoal,
  SavingsGoalBill,
} from "@/lib/firebase/schema/savings-goals";
import type { Cadence } from "@/lib/schedule";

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
