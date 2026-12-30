import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { resultOf } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";

const { LongTerm, ShortTerm } = ReconciliationAccountTier;

interface Payment {
  amount: number;
  date: string;
  ledgerId?: string;
  payingAccountId?: string;
}

interface Scenario {
  enteredOn?: string;
  /** What each Ledger holds before any payment posts. */
  opening?: Record<string, number>;
  payments: readonly Payment[];
  today?: string;
}

/** What January's plan keeps in Everyday and in Long-term, and each cash. */
function january({
  enteredOn = "2027-01-01",
  opening = { home: 20000 },
  payments,
  today = "2027-01-01",
}: Scenario) {
  const billPayments = payments.map((payment, i) =>
    makeBillPayment({
      billId: `bill-${String(i)}`,
      id: `payment-${String(i)}`,
      isPosted: payment.date <= today,
      ledgerId: "home",
      ...payment,
    }),
  );
  const ledgers = Object.entries(opening).map(([ledgerId, cash]) => ({
    cashBalance:
      cash -
      billPayments
        .filter((p) => p.isPosted && p.ledgerId === ledgerId)
        .reduce((sum, { amount }) => sum + amount, 0),
    investmentBalance: 0,
    ledgerId,
    monthlyInvestmentTarget: 0,
  }));
  const { ledgerCash, tierTargets } = resultOf({
    accountBalances: { early: 15000, late: 12000, mm: 30000 },
    accounts: [
      { id: "early", name: "Early", tier: ShortTerm },
      { id: "late", name: "Late", tier: ShortTerm },
      { id: "mm", name: "Money market", tier: LongTerm },
    ],
    billPayments,
    cashEnteredOn: { early: enteredOn, late: enteredOn, mm: enteredOn },
    chosenPrimaryAccountId: "early",
    holdingBalances: {},
    holdings: [],
    ledgers,
    month: "2027-01",
  });
  return { everyday: tierTargets.shortTerm, longTerm: ledgerCash };
}

// Each amount is distinct, so a total says exactly which payments are in it.
// Early holds January's (1 + 16 + 512), Late holds February's (128 + 256).
const PAYMENTS: Payment[] = [
  { amount: 1, date: "2027-01-01" },
  { amount: 2, date: "2027-01-01", payingAccountId: "late" },
  { amount: 4, date: "2027-01-15", payingAccountId: "late" },
  { amount: 16, date: "2027-01-31" },
  { amount: 64, date: "2027-02-01" },
  { amount: 128, date: "2027-02-14", payingAccountId: "late" },
  { amount: 256, date: "2027-02-28", payingAccountId: "late" },
  { amount: 512, date: "2027-01-10" },
];
const HELD = 1 + 16 + 512 + (128 + 256);

const DAYS = ["2027-01-01", "2027-01-15", "2027-01-31"];

describe("calculateReconciliation — cash held for Bills", () => {
  it.each(DAYS)("holds the same with balances entered on %s", (enteredOn) => {
    expect(
      january({ enteredOn, payments: PAYMENTS, today: enteredOn }),
    ).toEqual(expect.objectContaining({ everyday: HELD }));
  });

  it.each([...DAYS, "2027-02-14", "2027-03-02"])(
    "holds the same viewed on %s",
    (today) => {
      expect(january({ payments: PAYMENTS, today }).everyday).toBe(HELD);
    },
  );

  it("holds each payment once, in Everyday or its Ledger's cash", () => {
    const { everyday, longTerm } = january({
      payments: PAYMENTS,
      today: "2026-12-31",
    });
    expect(everyday + longTerm).toBe(20000);
  });

  it("leaves a payment that isn't held in its Ledger until it posts", () => {
    const unheld = [
      { amount: 1000, date: "2027-01-05" },
      { amount: 300, date: "2027-02-10" },
    ];
    expect(
      ["2027-01-31", "2027-02-10"].map(
        (today) => january({ payments: unheld, today }).longTerm,
      ),
    ).toEqual([
      // January's payment has posted, and is held: 20000 − 1000 − 1000.
      18000, 17700,
    ]);
  });

  describe("never keeps more than a Ledger's cash or its held payments", () => {
    it.each([
      ["with more cash than payments", 5000, 5000],
      ["with less cash than payments", 700, 1800],
      ["with cash below zero", -200, 1800],
    ])("%s", (_name, cash, most) => {
      const { everyday, longTerm } = january({
        opening: { home: cash },
        payments: [{ amount: 1800, date: "2027-01-05" }],
      });
      expect(everyday + longTerm).toBe(most);
    });

    it("for each Ledger apart", () => {
      const { everyday, longTerm } = january({
        opening: { car: 100, home: 5000 },
        payments: [
          { amount: 1800, date: "2027-01-05", ledgerId: "home" },
          { amount: 400, date: "2027-01-20", ledgerId: "car" },
        ],
      });
      // Home's $5,000 cash, and Car's $400 payment.
      expect(everyday + longTerm).toBe(5400);
    });
  });

  it("holds an edited payment at its new amount", () => {
    const edited = PAYMENTS.map((p) =>
      p.amount === 512 ? { ...p, amount: 3512 } : p,
    );
    expect(january({ payments: edited }).everyday).toBe(HELD + 3000);
  });

  it("holds nothing for a skipped payment", () => {
    const rest = PAYMENTS.filter(({ amount }) => amount !== 512);
    // Early's February is now the larger: 64 over 1 + 16.
    expect(january({ payments: rest }).everyday).toBe(64 + 128 + 256);
  });
});
