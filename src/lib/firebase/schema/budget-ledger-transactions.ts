import { z } from "zod";

import { type CalendarDay, calendarDaySchema } from "@/lib/calendar-day";

export enum BudgetLedgerTransactionType {
  Deposit = "deposit",
  Expense = "expense",
}

const FirebaseBudgetLedgerTransactionSchema = z.object({
  type: z.enum(BudgetLedgerTransactionType),
  date: calendarDaySchema,
  amount: z.number(),
  description: z.string(),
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
}

/** Throws when `date` is not a `YYYY-MM-DD` calendar day. */
export function budgetLedgerTransactionToFirebase(
  transaction: Omit<BudgetLedgerTransaction, "id" | "ledgerId">,
): FirebaseBudgetLedgerTransaction {
  return {
    type: transaction.type,
    date: calendarDaySchema.parse(transaction.date),
    amount: transaction.amount,
    description: transaction.description,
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
  };
}
