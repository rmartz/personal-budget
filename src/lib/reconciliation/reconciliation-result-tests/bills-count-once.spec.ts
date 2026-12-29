import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { resultOf } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";

const { LongTerm, ShortTerm } = ReconciliationAccountTier;

const OPENING = 20000;

interface Payment {
  amount: number;
  date: string;
  payingAccountId?: string;
}

/**
 * What January's plan keeps for the Bills: Everyday's part and the Ledger's,
 * as of `today`. The Ledger started with $20,000 and pays only these.
 */
function keptFor(
  payments: readonly Payment[],
  today: string,
  entered: Record<string, string>,
  chosenPrimaryAccountId?: string,
) {
  const billPayments = payments.map(
    ({ amount, date, payingAccountId }, i): LedgerBillPayment =>
      makeBillPayment({
        amount,
        billId: `bill-${String(i)}`,
        date,
        id: `payment-${String(i)}`,
        // January's Ledger figures stop at its end, as every month's do.
        isPosted: date <= today && date <= "2027-01-31",
        ...(payingAccountId !== undefined ? { payingAccountId } : {}),
      }),
  );
  const posted = billPayments
    .filter(({ isPosted }) => isPosted)
    .reduce((sum, { amount }) => sum + amount, 0);
  const { ledgerCash, tierTargets } = resultOf({
    accountBalances: { early: 15000, late: 12000, mm: 30000 },
    accounts: [
      { id: "early", name: "Early", tier: ShortTerm },
      { id: "late", name: "Late", tier: ShortTerm },
      { id: "mm", name: "Money market", tier: LongTerm },
    ],
    billPayments,
    cashEnteredOn: { ...entered, mm: today },
    ...(chosenPrimaryAccountId !== undefined ? { chosenPrimaryAccountId } : {}),
    holdingBalances: {},
    holdings: [],
    ledgers: [
      {
        cashBalance: OPENING - posted,
        investmentBalance: 0,
        ledgerId: "home",
        monthlyInvestmentTarget: 0,
      },
    ],
  });
  return { everyday: tierTargets.shortTerm, ledger: ledgerCash };
}

// Each amount is distinct, so a total says exactly which payments are in it.
const PAYMENTS: Payment[] = [
  { amount: 1, date: "2027-01-01", payingAccountId: "early" },
  { amount: 2, date: "2027-01-01", payingAccountId: "late" },
  { amount: 4, date: "2027-01-14", payingAccountId: "late" },
  { amount: 8, date: "2027-01-15", payingAccountId: "late" },
  { amount: 16, date: "2027-01-31", payingAccountId: "early" },
  { amount: 32, date: "2027-01-31", payingAccountId: "late" },
  { amount: 64, date: "2027-02-01", payingAccountId: "early" },
  { amount: 128, date: "2027-02-14", payingAccountId: "late" },
  { amount: 256, date: "2027-02-15", payingAccountId: "late" },
  { amount: 512, date: "2027-01-10" },
  { amount: 1024, date: "2027-02-10" },
];

const TODAYS = [
  "2027-01-15",
  "2027-01-16",
  "2027-01-31",
  "2027-02-01",
  "2027-02-14",
  "2027-02-20",
];

describe("calculateReconciliation — every Bill payment counts once", () => {
  const entered = { early: "2027-01-01", late: "2027-01-15" };

  describe.each([
    // Late's payments of January 1 and 14 left it before its balance was
    // entered, and so did January 10's when Late pays the unassigned Bills.
    ["early", 2 + 4],
    ["late", 2 + 4 + 512],
  ])("with %s as the Primary", (primary, paidBefore) => {
    it.each(TODAYS)("in Everyday or the Ledger, on %s", (today) => {
      const { everyday, ledger } = keptFor(PAYMENTS, today, entered, primary);
      expect(everyday + ledger).toBe(OPENING - paidBefore);
    });

    it("in the same Everyday target whatever the day", () => {
      expect(
        new Set(
          TODAYS.map(
            (today) => keptFor(PAYMENTS, today, entered, primary).everyday,
          ),
        ).size,
      ).toBe(1);
    });
  });

  it("each in its own account's window", () => {
    expect(keptFor(PAYMENTS, "2027-01-15", entered, "early").everyday).toBe(
      1 + 16 + 512 + (8 + 32 + 128),
    );
  });

  it("with the Primary worked out rather than chosen", () => {
    const { everyday, ledger } = keptFor(PAYMENTS, "2027-01-15", entered);
    expect([OPENING - (2 + 4), OPENING - (2 + 4 + 512)]).toContain(
      everyday + ledger,
    );
  });

  it("across a short month, entered on the 31st", () => {
    const onThe31st = { early: "2027-01-31", late: "2027-01-31" };
    const payments = [
      { amount: 1, date: "2027-01-30" },
      { amount: 2, date: "2027-01-31" },
      { amount: 4, date: "2027-02-28" },
      { amount: 8, date: "2027-03-01" },
    ];
    expect(
      ["2027-01-31", "2027-02-28", "2027-03-05"].map((today) => {
        const kept = keptFor(payments, today, onThe31st, "early");
        return [kept.everyday, kept.everyday + kept.ledger];
      }),
    ).toEqual([
      [6, OPENING - 1],
      [6, OPENING - 1],
      [6, OPENING - 1],
    ]);
  });

  it("not at all once it is skipped", () => {
    const [first, ...rest] = PAYMENTS;
    const { everyday, ledger } = keptFor(rest, "2027-01-15", entered, "early");
    expect(first?.amount).toBe(1);
    expect(everyday + ledger).toBe(OPENING - (2 + 4));
  });

  it("at its new amount once it is edited", () => {
    const edited = PAYMENTS.map((p) =>
      p.amount === 128 ? { ...p, amount: 3128 } : p,
    );
    const before = keptFor(PAYMENTS, "2027-01-15", entered, "early");
    const after = keptFor(edited, "2027-01-15", entered, "early");
    expect([
      after.everyday - before.everyday,
      after.ledger - before.ledger,
    ]).toEqual([3000, -3000]);
  });

  it("once when it is moved out of the window", () => {
    const moved = PAYMENTS.map((p) =>
      p.amount === 128 ? { ...p, date: "2027-02-15" } : p,
    );
    const before = keptFor(PAYMENTS, "2027-01-15", entered, "early");
    const after = keptFor(moved, "2027-01-15", entered, "early");
    expect([
      after.everyday - before.everyday,
      after.ledger - before.ledger,
    ]).toEqual([-128, 128]);
  });
});
