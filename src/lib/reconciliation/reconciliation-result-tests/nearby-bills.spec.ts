import { describe, expect, it } from "vitest";

import type { CalendarDay } from "@/lib/calendar-day";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { NearbyBillPayment } from "@/lib/reconciliation/bill-payments";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import {
  checking,
  moneyMarket,
  resultOf,
  savings,
} from "@/lib/reconciliation/reconciliation-result-tests/fixtures";

const makeNearby = (
  billId: string,
  amount: number,
  date: string,
): NearbyBillPayment => ({
  ...makeBillPayment({ amount, billId, date, id: billId }),
  due: "after",
});

/** The Ledger that pays the Bills. */
const homeWith = (cashBalance: number, investmentBalance = 0) => [
  {
    cashBalance,
    investmentBalance,
    ledgerId: "home",
    monthlyInvestmentTarget: 0,
  },
];

const everyday = { ...checking, targetFloat: 0 };

describe("calculateReconciliation — a nearby Bill paid early (#1360)", () => {
  it("sells nothing for one due before it on the same Ledger", () => {
    const result = resultOf({
      accountBalances: { checking: 700, mm: 0 },
      accounts: [everyday, moneyMarket],
      billPayments: [],
      holdingBalances: { index: 5000 },
      holdings: [{ id: "index", targetPercent: 100 }],
      ledgers: homeWith(1000, 5000),
      nearbyBillPayments: [
        makeNearby("rent", 1000, "2027-01-01"),
        makeNearby("water", 500, "2027-01-02"),
      ],
      paidBillPayments: { water: true },
    });
    expect([result.recommendedInvestment, result.cashGap]).toEqual([0, 0]);
    expect(result.nearbyBills).toEqual({
      held: [{ amount: 700, id: "rent", invested: 300 }],
      invested: 300,
      notCovered: 0,
    });
  });
});

describe("calculateReconciliation — a nearby Bill marked paid after its balance (#1384)", () => {
  const after = (balance: number, enteredOn: CalendarDay) =>
    resultOf({
      accountBalances: { checking: balance, mm: 2000 },
      accounts: [everyday, moneyMarket],
      billPayments: [],
      cashEnteredOn: { checking: enteredOn },
      holdingBalances: {},
      holdings: [],
      ledgers: homeWith(1000),
      nearbyBillPayments: [makeNearby("rent", 1800, "2027-01-01")],
      paidBillPayments: {
        rent: { accountId: "checking", paidOn: "2026-12-20" },
      },
    });

  it.each([
    ["stays held while that balance is older", 3000, "2026-12-01", 3200],
    ["is freed once the balance is without it", 1200, "2026-12-20", 3200],
    ["is freed when the balance is confirmed", 3000, "2026-12-20", 5000],
  ] as const)("%s", (_name, balance, enteredOn, unallocated) => {
    expect(after(balance, enteredOn).unallocatedCash).toBe(unallocated);
  });
});

describe("calculateReconciliation — a nearby Bill that takes all the cash left (#1360)", () => {
  it("leaves exactly $0 unallocated, with no rounding error", () => {
    const result = resultOf({
      accountBalances: { checking: 412.6, mm: 1018.89, mm2: 74.35 },
      accounts: [
        everyday,
        { ...moneyMarket, targetFloat: 1.61 },
        { ...moneyMarket, id: "mm2", targetFloat: 339.91 },
      ],
      billPayments: [],
      holdingBalances: {},
      holdings: [],
      ledgers: homeWith(496.61),
      nearbyBillPayments: [makeNearby("rent", 1624.5, "2027-01-01")],
    });
    expect(result.unallocatedCash).toBe(0);
  });
});

describe("calculateReconciliation — a nearby Bill in a month short of cash (#1360)", () => {
  // $3,000 in the accounts for $1,000 of Bills, $500 of Savings and $2,000 of
  // Ledger cash: $500 short.
  const short = (nearbyBillPayments: NearbyBillPayment[]) =>
    resultOf({
      accountBalances: { checking: 1000, mm: 1500, savings: 500 },
      accounts: [everyday, { ...savings, targetFloat: 500 }, moneyMarket],
      billPayments: [makeBillPayment({ amount: 1000 })],
      holdingBalances: {},
      holdings: [],
      ledgers: homeWith(2000),
      nearbyBillPayments,
    });
  const savingsTarget = (result: ReturnType<typeof short>) =>
    result.accountTargets?.find(({ accountId }) => accountId === "savings")
      ?.target;

  it("takes nothing from Savings for it", () => {
    const result = short([makeNearby("rent", 2000, "2027-01-01")]);
    expect(savingsTarget(result)).toBe(500);
    expect(result.nearbyBills).toEqual({
      held: [{ amount: 1500, id: "rent" }],
      notCovered: 500,
    });
  });

  it("is short by the same amount with it", () => {
    expect(short([makeNearby("rent", 2000, "2027-01-01")]).cashGap).toBe(
      short([]).cashGap,
    );
  });

  it("holds it in full where the Ledgers' other cash covers the gap", () => {
    expect(
      short([makeNearby("rent", 1200, "2027-01-01")]).nearbyBills,
    ).toMatchObject({ notCovered: 0 });
  });
});

describe("calculateReconciliation — a nearby Bill and an inferred Primary (#1360)", () => {
  const nearby = [makeNearby("rent", 2000, "2027-01-01")];

  it("never moves it with no Everyday account", () => {
    expect(
      resultOf({
        accountBalances: { mm: 3000, savings: 1500 },
        accounts: [{ ...savings, targetFloat: 1500 }, moneyMarket],
        billPayments: [],
        ledgers: homeWith(3000),
        nearbyBillPayments: nearby,
      }).primaryAccountId,
    ).toBe("mm");
  });

  it("never moves it for one due before the month", () => {
    // The Ledger held $3,000, and its figures count the $2,000 as spent.
    expect(
      resultOf({
        accountBalances: { mm: 1000, savings: 2000 },
        accounts: [{ ...savings, targetFloat: 1500 }, moneyMarket],
        billPayments: [],
        earlyBills: { rent: 2000 },
        ledgers: homeWith(1000),
        nearbyBillPayments: [
          { ...makeNearby("rent", 2000, "2026-11-30"), due: "before" },
        ],
      }).primaryAccountId,
    ).toBe("mm");
  });

  it("keeps it where following the plan leaves nothing more to move", () => {
    // The largest balance is Savings, but the highest target is not.
    const planFrom = (accountBalances: Record<string, number>) =>
      resultOf({
        accountBalances,
        accounts: [{ ...savings, targetFloat: 0 }, moneyMarket],
        billPayments: [makeBillPayment({ amount: 500 })],
        holdingBalances: {},
        holdings: [],
        ledgers: homeWith(700),
      });
    const first = planFrom({ mm: 0, savings: 1200 });
    expect(first.primaryAccountId).toBe("mm");
    const after = Object.fromEntries(
      (first.accountTargets ?? []).map(({ accountId, target }) => [
        accountId,
        target,
      ]),
    );
    expect(planFrom(after).accountTransfers).toEqual([]);
  });

  it("never moves it between Everyday accounts", () => {
    const joint = {
      id: "joint",
      name: "Joint",
      targetFloat: 0,
      tier: ReconciliationAccountTier.ShortTerm,
    };
    expect(
      resultOf({
        accountBalances: { checking: 1500, joint: 1000, mm: 3000 },
        accounts: [checking, joint, moneyMarket],
        billPayments: [],
        ledgers: homeWith(3000),
        nearbyBillPayments: nearby.map((payment) => ({
          ...payment,
          payingAccountId: "joint",
        })),
      }).primaryAccountId,
    ).toBe("checking");
  });
});
