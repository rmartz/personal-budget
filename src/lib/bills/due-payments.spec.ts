import { describe, expect, it } from "vitest";

import { billHorizon, duePaymentWrites } from "@/lib/bills/due-payments";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const now = new Date("2026-12-28T12:00:00.000Z");

function makeBill(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  const bill = makeGoal({
    id: "phone",
    name: "Phone",
    refills: true,
    createdAt: "2026-12-01",
    cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
    periodAmount: 60,
    bill: { nextDueOn: "2027-01-01" },
    ...overrides,
  });
  delete bill.targetAmount;
  return bill;
}

const write = (
  goals: BudgetLedgerSavingsGoal[],
  storedIds: string[] = [],
  today = "2026-12-28",
) =>
  duePaymentWrites(
    goals,
    new Map(),
    new Map([["ledger-1", new Set(storedIds)]]),
    today,
    now,
  );

describe("billHorizon", () => {
  it("is the last day whose Bills next month holds cash for (#1360)", () => {
    expect(billHorizon("2026-12-28")).toBe("2027-02-05");
  });
});

describe("duePaymentWrites (#1291)", () => {
  it("writes each payment due through the horizon, and moves nextDueOn on", () => {
    expect(write([makeBill()])).toEqual({
      "budgetLedgerSavingsGoals/ledger-1/phone/bill/nextDueOn": "2027-02-12",
      ...Object.fromEntries(
        ["2027-01-01", "2027-01-15", "2027-01-29"].map((day) => [
          `budgetLedgerTransactions/ledger-1/phone_${day}`,
          {
            amount: 60,
            billDueOn: day,
            createdAt: "2026-12-28T12:00:00.000Z",
            date: day,
            description: "Phone",
            estimated: true,
            goalId: "phone",
            order: "V",
            type: "expense",
          },
        ]),
      ),
    });
  });

  it("writes one due on the last day next month holds, and none after", () => {
    const daysFrom = (anchorOn: string) =>
      Object.keys(
        write([
          makeBill({
            bill: { nextDueOn: anchorOn },
            cadence: { anchorOn, every: 1, unit: "month" },
          }),
        ]),
      ).filter((path) => path.startsWith("budgetLedgerTransactions/"));
    expect(daysFrom("2027-02-05")).toHaveLength(1);
    expect(daysFrom("2027-02-06")).toHaveLength(0);
  });

  it("never estimates a fixed Bill's payment", () => {
    const writes = write([
      makeBill({ bill: { isFixed: true, nextDueOn: "2027-01-01" } }),
    ]);
    expect(
      writes["budgetLedgerTransactions/ledger-1/phone_2027-01-01"],
    ).not.toHaveProperty("estimated");
  });

  it("leaves a payment already stored alone, read or not", () => {
    const writes = write([makeBill()], ["phone_2027-01-15"]);
    expect(Object.keys(writes)).not.toContain(
      "budgetLedgerTransactions/ledger-1/phone_2027-01-15",
    );
    expect(Object.keys(writes)).toHaveLength(3);
  });

  it("writes nothing when the next payment is past the horizon", () => {
    expect(write([makeBill({ bill: { nextDueOn: "2027-02-12" } })])).toEqual(
      {},
    );
  });

  it("writes nothing for a closed or deleted Bill, or a Budget", () => {
    expect(
      write([
        makeBill({ closedAt: "2026-12-20" }),
        makeBill({ deletedAt: "2026-12-20" }),
        makeBill({ bill: undefined }),
      ]),
    ).toEqual({});
  });

  it("passes over a due day before the Bill was created", () => {
    const writes = write([
      makeBill({
        bill: { nextDueOn: "2026-12-04" },
        cadence: { anchorOn: "2026-12-04", every: 2, unit: "week" },
        createdAt: "2026-12-10",
      }),
    ]);
    expect(Object.keys(writes)).not.toContain(
      "budgetLedgerTransactions/ledger-1/phone_2026-12-04",
    );
    expect(Object.keys(writes)).toContain(
      "budgetLedgerTransactions/ledger-1/phone_2026-12-18",
    );
  });

  it("passes over the due days while a reopened Bill was closed", () => {
    const writes = write([
      makeBill({
        bill: { nextDueOn: "2026-11-20" },
        cadence: { anchorOn: "2026-11-20", every: 2, unit: "week" },
        closedPeriods: [{ closedAt: "2026-11-15", reopenedAt: "2026-12-20" }],
      }),
    ]);
    const days = Object.keys(writes)
      .filter((path) => path.startsWith("budgetLedgerTransactions/"))
      .map((path) => path.slice(-10));
    expect(days).toEqual(["2027-01-01", "2027-01-15", "2027-01-29"]);
  });

  it("orders a payment after the transactions already on its day", () => {
    const writes = duePaymentWrites(
      [makeBill()],
      new Map([["ledger-1", [makeExpense("2027-01-01", 5, { id: "coffee" })]]]),
      new Map([["ledger-1", new Set(["coffee"])]]),
      "2026-12-28",
      now,
    );
    expect(
      writes["budgetLedgerTransactions/ledger-1/phone_2027-01-01"],
    ).toMatchObject({ order: "l" });
  });
});
