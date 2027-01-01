import { describe, expect, it } from "vitest";

import {
  closedMonthToFirebase,
  firebaseToClosedMonth,
} from "@/lib/firebase/schema/closed-months";
import { cardPayments } from "@/lib/reconciliation/card-payments";
import { cardReserves } from "@/lib/reconciliation/card-reserves";
import { cashBreakdown } from "@/lib/reconciliation/cash-breakdown";
import { buildClosedMonth } from "@/lib/reconciliation/closed-month";
import { countedBills } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import {
  closedHeldForCards,
  heldForCards,
} from "@/lib/reconciliation/held-for-cards";
import {
  heldByAccount,
  monthBills,
  sumByAccount,
} from "@/lib/reconciliation/month-bills";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import { makeInputs } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";

const rewards = { id: "rewards", name: "Rewards Card" };
const store = { id: "store", name: "Store Card" };

// Checking's balance was entered on the 10th, so Rent, due on the 1st, counts
// as paid and only Electric is held. $640.10 of statements and $209.95 pending.
const electric = makeBillPayment({
  amount: 95.35,
  billId: "electric",
  date: "2026-12-20",
  id: "electric_2026-12-20",
});
const inputs = makeInputs({
  billPayments: [makeBillPayment(), electric],
  cardBalances: {
    rewards: { statementBalance: 410.1, totalBalance: 520.05 },
    store: { statementBalance: 230, totalBalance: 330 },
  },
  cards: [rewards, store],
  cashEnteredOn: { checking: "2026-12-10" },
});

function total(byAccount: Record<string, number>): number {
  return Object.values(byAccount).reduce((sum, amount) => sum + amount, 0);
}

/** The month as it is stored once closed, and read back. */
function closed(overrides: Partial<ReconciliationInputs> = {}) {
  const source = { ...inputs, ...overrides };
  return firebaseToClosedMonth(
    closedMonthToFirebase(
      buildClosedMonth(
        {
          accounts: source.accounts,
          bills: countedBills({ ...source, earlyBills: source.earlyBills }),
          cards: source.cards,
          entries: {
            accountBalances: source.accountBalances,
            alreadyInvestedThisMonth: source.alreadyInvestedThisMonth,
            cardBalances: source.cardBalances,
            holdingBalances: source.holdingBalances,
            paidBillPayments: {},
          },
          holdings: source.holdings.map((h) => ({ ...h, name: h.id })),
          outcome: calculateReconciliation(source),
          posture: source.posture,
        },
        new Date("2027-01-01T12:00:00.000Z"),
      ),
    ),
  );
}

describe("heldForCards", () => {
  it("adds up every card's statement and pending charges", () => {
    expect(heldForCards(inputs.cards, inputs.cardBalances)).toBe(850.05);
  });

  it("counts nothing for a card in credit after a refund", () => {
    expect(
      heldForCards([rewards, store], {
        rewards: { statementBalance: -40, totalBalance: -40 },
        store: { statementBalance: 230 },
      }),
    ).toBe(230);
  });
});

// The Cash card's rows must match the lines under the accounts in Cash tiers.
describe("heldForCards — the Cash card's rows", () => {
  const { result } = calculateReconciliation(inputs);
  const split =
    result &&
    cashBreakdown(result, heldForCards(inputs.cards, inputs.cardBalances))
      .expensesSplit;

  it("shows the sum of the accounts' Bills lines as Bills", () => {
    expect(split?.byKind?.bills).toBe(
      total(
        heldByAccount(
          monthBills(
            countedBills({ ...inputs, earlyBills: undefined }),
            inputs.accounts,
          ),
        ),
      ),
    );
  });

  it("shows the sum of the accounts' card lines as Credit cards", () => {
    const placed = { ...inputs, primaryAccountId: result?.primaryAccountId };
    expect(split?.byKind?.cards).toBeCloseTo(
      total(sumByAccount(cardPayments(placed))) +
        total(sumByAccount(cardReserves(placed))),
      2,
    );
  });

  it("adds up to the one figure they came from", () => {
    expect([split?.byKind, split?.expenses]).toEqual([
      { bills: 95.35, cards: 850.05 },
      945.4,
    ]);
  });
});

describe("closedHeldForCards", () => {
  it("tells the cards apart when the stored rows add up to the result", () => {
    expect(closedHeldForCards(closed())).toBe(850.05);
  });

  it("is zero for a month with no cards", () => {
    expect(closedHeldForCards(closed({ cardBalances: {}, cards: [] }))).toBe(0);
  });

  it("is zero with no cards even when the Bills don't add up", () => {
    const month = closed({ cardBalances: {}, cards: [] });
    expect(closedHeldForCards({ ...month, expenses: [] })).toBe(0);
  });

  it("counts a paid Bill whose cash was still held", () => {
    const month = closed();
    const [paidRent, ...others] = month.expenses;
    const result = month.outcome.result!;
    const held = {
      ...month,
      expenses: [{ ...paidRent!, held: true as const }, ...others],
      outcome: {
        ...month.outcome,
        result: {
          ...result,
          tierTargets: {
            ...result.tierTargets,
            shortTerm: result.tierTargets.shortTerm + paidRent!.amount,
          },
        },
      },
    };
    expect(closedHeldForCards(held)).toBe(850.05);
  });

  it("counts what was held for a Bill due just outside the month (#1360)", () => {
    const nearby = makeBillPayment({
      amount: 75.2,
      billId: "water",
      date: "2027-01-02",
      id: "water_2027-01-02",
    });
    const month = closed({ nearbyBillPayments: [{ ...nearby, due: "after" }] });
    expect(month.outcome.result?.nearbyBills?.held).toEqual([
      { amount: 75.2, id: nearby.id },
    ]);
    expect(closedHeldForCards(month)).toBe(850.05);
  });

  it("is absent when the stored rows don't add up to the result", () => {
    const month = closed();
    expect(
      closedHeldForCards({ ...month, expenses: month.expenses.slice(0, 1) }),
    ).toBeUndefined();
  });

  it("is absent for a month closed before accounts had targets", () => {
    const month = closed();
    expect(
      closedHeldForCards({
        ...month,
        outcome: {
          ...month.outcome,
          result: { ...month.outcome.result!, accountTargets: undefined },
        },
      }),
    ).toBeUndefined();
  });

  it("is absent for a month that closed without a result", () => {
    const month = closed();
    expect(
      closedHeldForCards({
        ...month,
        outcome: { ...month.outcome, result: undefined },
      }),
    ).toBeUndefined();
  });
});
