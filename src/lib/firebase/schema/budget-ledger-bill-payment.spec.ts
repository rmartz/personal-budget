import { describe, expect, it } from "vitest";

import {
  budgetLedgerTransactionToFirebase,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const storedPayment = {
  amount: 60,
  billDueOn: "2027-01-15",
  createdAt: "2026-12-28T12:00:00.000Z",
  date: "2027-01-15",
  description: "Phone",
  estimated: true,
  goalId: "phone",
  order: "V",
  type: "expense",
};

const read = (data: unknown) =>
  firebaseToBudgetLedgerTransaction("phone_2027-01-15", "ledger-1", data);

describe("a Bill's payment (#1291)", () => {
  it("reads and writes back its due day and estimate", () => {
    const payment = read(storedPayment);
    expect(
      budgetLedgerTransactionToFirebase({
        amount: payment.amount,
        billDueOn: payment.billDueOn,
        createdAt: payment.createdAt,
        date: payment.date,
        description: payment.description,
        estimated: payment.estimated,
        goalId: payment.goalId,
        order: payment.order,
        type: payment.type,
      }),
    ).toEqual(storedPayment);
  });

  it("keeps its due day when its date moves", () => {
    expect(read({ ...storedPayment, date: "2027-01-17" }).billDueOn).toBe(
      "2027-01-15",
    );
  });

  it("drops the payment fields from an expense that names no Bill, or a deposit", () => {
    for (const record of [
      { ...storedPayment, goalId: undefined },
      { ...storedPayment, type: "deposit" },
    ]) {
      const tx = read(record);
      expect([tx.billDueOn, tx.estimated]).toEqual([undefined, undefined]);
    }
  });
});
