import { z } from "zod";

import { type CalendarDay, calendarDaySchema } from "@/lib/calendar-day";
import { type OrderKey, orderKeySchema } from "@/lib/ledgers/order-key";

export enum BudgetLedgerTransactionType {
  Deposit = "deposit",
  Expense = "expense",
}

const FirebaseBudgetLedgerTransactionSchema = z.object({
  type: z.enum(BudgetLedgerTransactionType),
  date: calendarDaySchema,
  amount: z.number(),
  description: z.string(),
  createdAt: z.iso.datetime(),
  order: orderKeySchema,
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
}

/** A transaction as the user enters it, before it is saved. */
export type NewBudgetLedgerTransaction = Omit<
  BudgetLedgerTransaction,
  "id" | "ledgerId" | "createdAt" | "order"
>;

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
  };
}
