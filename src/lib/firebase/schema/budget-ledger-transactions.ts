import { z } from "zod";

import { type CalendarDay, calendarDaySchema } from "@/lib/calendar-day";
import { type OrderKey, orderKeySchema } from "@/lib/ledgers/order-key";
import { toCents } from "@/lib/reconciliation/to-cents";

export enum BudgetLedgerTransactionType {
  Deposit = "deposit",
  Expense = "expense",
}

/**
 * What sets a deposit apart from an ordinary one (#849). A `"oneOff"` deposit
 * is a bonus, gift or tax refund; a `"startingBalance"` is the money a ledger
 * starts with, reserved for #849's starting balance and also one-off. Either
 * funds goals as any deposit does, but stays out of the deposit rate that
 * projects goal ETAs (`isOneOffDeposit`).
 *
 * An `"investmentMove"` (#1137) is no deposit at all: it moves money between
 * the ledger's cash and its investments (`investedChangeOf`). It is stored as
 * a $0 deposit, so every total, and an older release that doesn't know the
 * kind, counts it as nothing.
 */
export const DEPOSIT_KINDS = [
  "investmentMove",
  "oneOff",
  "startingBalance",
] as const;
export type DepositKind = (typeof DEPOSIT_KINDS)[number];

const FirebaseBudgetLedgerTransactionSchema = z.object({
  type: z.enum(BudgetLedgerTransactionType),
  date: calendarDaySchema,
  amount: z.number(),
  description: z.string(),
  createdAt: z.iso.datetime(),
  order: orderKeySchema,
  goalId: z.string().optional(),
  notes: z.string().optional(),
  // A kind this release doesn't know reads as an ordinary deposit.
  kind: z.enum(DEPOSIT_KINDS).optional().catch(undefined),
  investedAmount: z.number().nonnegative().optional().catch(undefined),
  investedChange: z.number().optional().catch(undefined),
  transferId: z.string().optional(),
  // A Bill's payment (#1291): the due day it was written for. A bad value
  // reads as none: the expense still names its Bill in goalId.
  billDueOn: calendarDaySchema.optional().catch(undefined),
  estimated: z.literal(true).optional().catch(undefined),
});

export type FirebaseBudgetLedgerTransaction = z.infer<
  typeof FirebaseBudgetLedgerTransactionSchema
>;

export interface BudgetLedgerTransaction {
  id: string;
  ledgerId: string;
  type: BudgetLedgerTransactionType;
  /** The calendar day the user picked, as `YYYY-MM-DD`. */
  date: CalendarDay;
  amount: number;
  description: string;
  /** When the transaction was entered, set once on save. */
  createdAt: Date;
  /**
   * Orders transactions that share a `date`. Set on save, and again when the
   * date changes, to sort after the rest of the day.
   */
  order: OrderKey;
  /**
   * The savings goal an expense was a purchase for, or a deposit is earmarked
   * for or brought into the ledger with a moved goal. `goalLinkOf` says
   * which: `goalId` alone does not.
   */
  goalId?: string;
  /** Longer detail kept with the expense, such as a receipt or booking reference. */
  notes?: string;
  /**
   * What sets a deposit apart from an ordinary one (`DepositKind`, #849).
   * Only a deposit carries it: the converters drop it from an expense.
   */
  kind?: DepositKind;
  /**
   * The part of a starting balance's `amount` that was already invested when
   * the ledger started (#849): it goes straight to the ledger's invested
   * balance, past the cash cap. Only a starting balance carries it
   * (`startingInvestedOf`).
   */
  investedAmount?: number;
  /**
   * How far an investment move (#1137) changes the ledger's invested balance:
   * positive moves cash into investments, negative sells investments back to
   * cash. Cash changes by the opposite, so the total is unchanged. Only an
   * investment move carries it (`investedChangeOf`).
   */
  investedChange?: number;
  /**
   * Shared by the two halves of a transfer between ledgers, such as a moved
   * goal's funding (`isGoalTransfer`). Neither half is edited or deleted on
   * its own.
   */
  transferId?: string;
  /**
   * On a Bill's payment (#1291), the due day it was written for. It marks the
   * expense as the payment, whose `goalId` names the Bill, and is part of its
   * key, `{billId}_{billDueOn}`, so the same payment is never written twice.
   * Editing the payment's date keeps it. Only an expense carries it.
   */
  billDueOn?: CalendarDay;
  /**
   * On a varying Bill's payment (#1291): its amount is the Bill's estimate,
   * until the user edits or confirms it. Only a Bill's payment carries it.
   */
  estimated?: true;
}

/**
 * Whether a deposit is one-off (#849): a `"oneOff"` deposit or a starting
 * balance. It funds goals but stays out of the deposit rate.
 */
export function isOneOffDeposit(
  tx: Pick<BudgetLedgerTransaction, "kind">,
): boolean {
  return tx.kind === "oneOff" || tx.kind === "startingBalance";
}

/** Whether a transaction is an investment move (#1137), not a deposit. */
export function isInvestmentMove(
  tx: Pick<BudgetLedgerTransaction, "kind">,
): boolean {
  return tx.kind === "investmentMove";
}

/**
 * Whether `tx` is an expense of the ledger's own (from a Budget, a goal's
 * purchase or neither), not one side of a transfer: the kind that can name
 * a Budget, and that is checked as a spend when edited (#1250).
 */
export function isPlainExpense(
  tx: Pick<BudgetLedgerTransaction, "transferId" | "type">,
): boolean {
  return (
    tx.type === BudgetLedgerTransactionType.Expense &&
    tx.transferId === undefined
  );
}

/**
 * Whether `tx` is a deposit of the ledger's own, not one side of a transfer
 * (which is never changed on its own) or an investment move: the kind whose
 * edit and delete are checked against the Ledger's cash (#1264). A move back
 * to cash has only its delete checked (#1299). Its twin for an expense is
 * `isPlainExpense`.
 */
export function isPlainDeposit(
  tx: Pick<BudgetLedgerTransaction, "kind" | "transferId" | "type">,
): boolean {
  return (
    tx.type === BudgetLedgerTransactionType.Deposit &&
    tx.transferId === undefined &&
    !isInvestmentMove(tx)
  );
}

/**
 * How far an investment move (#1137) changes the ledger's invested balance,
 * to the cent: positive into investments, negative back to cash. 0 for any
 * other transaction.
 */
export function investedChangeOf(
  tx: Pick<BudgetLedgerTransaction, "investedChange" | "kind">,
): number {
  if (!isInvestmentMove(tx)) return 0;
  return toCents(tx.investedChange ?? 0) || 0;
}

/**
 * A starting balance's cash part (#849): the cash the ledger already held,
 * which stays cash even above the cash cap (#1136). 0 for any other
 * transaction.
 */
export function startingCashOf(
  tx: Pick<BudgetLedgerTransaction, "amount" | "investedAmount" | "kind">,
): number {
  if (tx.kind !== "startingBalance") return 0;
  return toCents(tx.amount - startingInvestedOf(tx));
}

/**
 * The already-invested part of a deposit (#849): a starting balance's
 * `investedAmount`, or 0 for any other transaction. It can exceed the
 * deposit's amount, whose cash part is negative when the ledger starts owing
 * money (#1155).
 */
export function startingInvestedOf(
  tx: Pick<BudgetLedgerTransaction, "amount" | "investedAmount" | "kind">,
): number {
  if (tx.kind !== "startingBalance") return 0;
  return Math.max(0, tx.investedAmount ?? 0);
}

/**
 * The kinds a user can give a deposit. Only the app writes a
 * `"startingBalance"` (#849), so no form or service caller can.
 */
export type EnteredDepositKind = Extract<DepositKind, "oneOff">;

/** A transaction as the user enters it, before it is saved. */
export type NewBudgetLedgerTransaction = Omit<
  BudgetLedgerTransaction,
  | "id"
  | "ledgerId"
  | "createdAt"
  | "order"
  | "kind"
  | "investedAmount"
  | "investedChange"
> & { kind?: EnteredDepositKind };

/**
 * Throws when `date` is not a `YYYY-MM-DD` calendar day or `order` is not an
 * order key.
 */
export function budgetLedgerTransactionToFirebase(
  transaction: Omit<BudgetLedgerTransaction, "id" | "ledgerId">,
): FirebaseBudgetLedgerTransaction {
  return {
    type: transaction.type,
    date: calendarDaySchema.parse(transaction.date),
    amount: transaction.amount,
    description: transaction.description,
    createdAt: transaction.createdAt.toISOString(),
    order: orderKeySchema.parse(transaction.order),
    ...(transaction.goalId !== undefined ? { goalId: transaction.goalId } : {}),
    ...(transaction.notes !== undefined ? { notes: transaction.notes } : {}),
    ...(transaction.kind !== undefined &&
    transaction.type === BudgetLedgerTransactionType.Deposit
      ? { kind: transaction.kind }
      : {}),
    ...(transaction.investedAmount !== undefined &&
    transaction.kind === "startingBalance"
      ? { investedAmount: transaction.investedAmount }
      : {}),
    ...(transaction.investedChange !== undefined &&
    transaction.kind === "investmentMove"
      ? { investedChange: transaction.investedChange }
      : {}),
    ...(transaction.transferId !== undefined
      ? { transferId: transaction.transferId }
      : {}),
    ...billPaymentFields(transaction),
  };
}

/**
 * A Bill payment's fields (#1291), kept only on an expense that names its
 * Bill, as on both the write and the read.
 */
function billPaymentFields(
  tx: Pick<
    BudgetLedgerTransaction,
    "billDueOn" | "estimated" | "goalId" | "type"
  >,
): Pick<BudgetLedgerTransaction, "billDueOn" | "estimated"> {
  if (
    tx.billDueOn === undefined ||
    tx.goalId === undefined ||
    tx.type !== BudgetLedgerTransactionType.Expense
  )
    return {};
  return {
    billDueOn: calendarDaySchema.parse(tx.billDueOn),
    ...(tx.estimated === true ? { estimated: true } : {}),
  };
}

export function firebaseToBudgetLedgerTransaction(
  id: string,
  ledgerId: string,
  data: unknown,
): BudgetLedgerTransaction {
  const parsed = FirebaseBudgetLedgerTransactionSchema.parse(data);
  return {
    id,
    ledgerId,
    type: parsed.type,
    date: parsed.date,
    amount: parsed.amount,
    description: parsed.description,
    createdAt: new Date(parsed.createdAt),
    order: parsed.order,
    ...(parsed.goalId !== undefined ? { goalId: parsed.goalId } : {}),
    ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
    ...(parsed.kind !== undefined &&
    parsed.type === BudgetLedgerTransactionType.Deposit
      ? { kind: parsed.kind }
      : {}),
    ...(parsed.investedAmount !== undefined &&
    parsed.kind === "startingBalance" &&
    parsed.type === BudgetLedgerTransactionType.Deposit
      ? { investedAmount: parsed.investedAmount }
      : {}),
    ...(parsed.investedChange !== undefined &&
    parsed.kind === "investmentMove" &&
    parsed.type === BudgetLedgerTransactionType.Deposit
      ? { investedChange: parsed.investedChange }
      : {}),
    ...(parsed.transferId !== undefined
      ? { transferId: parsed.transferId }
      : {}),
    ...billPaymentFields(parsed),
  };
}
