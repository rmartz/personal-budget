import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  buildClosedMonth,
  type ClosedMonthSource,
} from "@/lib/reconciliation/closed-month";
import {
  makeBillPayment,
  makeReconciliationResult,
} from "@/lib/reconciliation/fixtures";

const CLOSED_AT = new Date("2026-12-01T12:00:00.000Z");

const rent = {
  ...makeBillPayment({ amount: 1900, isFixed: true }),
  accountId: "a1",
  isPaid: false,
  isPaidByEntryDay: false,
};
const electric = {
  ...makeBillPayment({
    amount: 95,
    billId: "electric",
    date: "2026-12-20",
    estimated: true,
    id: "electric_2026-12-20",
    name: "Electric",
  }),
  accountId: "a1",
  isPaid: false,
  isPaidByEntryDay: false,
};

function makeSource(
  overrides: Partial<ClosedMonthSource> = {},
): ClosedMonthSource {
  return {
    accounts: [
      { id: "a1", name: "Checking", tier: ReconciliationAccountTier.ShortTerm },
    ],
    bills: { nearby: [], payments: [rent, electric] },
    cards: [{ id: "card-a", name: "Rewards Card" }],
    entries: {
      accountBalances: { a1: 5000 },
      alreadyInvestedThisMonth: 130,
      cardBalances: { "card-a": { statementBalance: 480 } },
      holdingBalances: {},
      paidBillPayments: {},
    },
    holdings: [{ id: "h1", name: "Index Fund", targetPercent: 100 }],
    outcome: {
      completeness: { isComplete: true, missingAccountIds: [] },
      estimatedExpenseIds: ["electric_2026-12-20"],
      holdingsNeeded: false,
      missingCardIds: ["card-a"],
      missingHoldingIds: ["h1"],
      result: undefined,
    },
    posture: Posture.Conservative,
    ...overrides,
  };
}

describe("buildClosedMonth", () => {
  it("keeps each Bill payment of the month as it was, on its day", () => {
    expect(buildClosedMonth(makeSource(), CLOSED_AT).expenses).toEqual([
      {
        amount: 1900,
        billId: "rent",
        dueOn: "2026-12-01",
        estimated: false,
        id: "rent_2026-12-01",
        ledgerId: "home",
        name: "Rent",
      },
      {
        amount: 95,
        billId: "electric",
        dueOn: "2026-12-20",
        estimated: true,
        id: "electric_2026-12-20",
        ledgerId: "home",
        name: "Electric",
      },
    ]);
  });

  it("keeps each account's balance with its name", () => {
    const closed = buildClosedMonth(
      makeSource({
        accounts: [
          {
            id: "a1",
            name: "Checking",
            tier: ReconciliationAccountTier.ShortTerm,
          },
        ],
      }),
      CLOSED_AT,
    );
    expect(closed.accounts).toEqual([
      { balance: 5000, id: "a1", name: "Checking" },
    ]);
  });

  it("keeps each card's balances with its name", () => {
    expect(buildClosedMonth(makeSource(), CLOSED_AT).cards).toEqual([
      { id: "card-a", name: "Rewards Card", statementBalance: 480 },
    ]);
  });

  it("keeps a holding not entered without a balance", () => {
    expect(buildClosedMonth(makeSource(), CLOSED_AT).holdings).toEqual([
      { balance: undefined, estimated: false, id: "h1", name: "Index Fund" },
    ]);
  });

  it("keeps a holding not entered at its estimate, estimated", () => {
    expect(
      buildClosedMonth(
        makeSource({ holdingEstimates: { h1: 8250 } }),
        CLOSED_AT,
      ).holdings,
    ).toEqual([
      { balance: 8250, estimated: true, id: "h1", name: "Index Fund" },
    ]);
  });

  it("keeps an entered holding at its balance, not its estimate", () => {
    const source = makeSource({ holdingEstimates: { h1: 8250 } });
    const closed = buildClosedMonth(
      {
        ...source,
        entries: { ...source.entries, holdingBalances: { h1: 8400 } },
      },
      CLOSED_AT,
    );
    expect(closed.holdings).toEqual([
      { balance: 8400, estimated: false, id: "h1", name: "Index Fund" },
    ]);
  });

  it("keeps the posture the outcome was worked out under", () => {
    expect(buildClosedMonth(makeSource(), CLOSED_AT).posture).toBe(
      Posture.Conservative,
    );
  });

  it("records when it closed", () => {
    expect(buildClosedMonth(makeSource(), CLOSED_AT).closedAt).toBe(CLOSED_AT);
  });

  it("keeps which Bill payments counted as paid (#1352)", () => {
    const source = makeSource();
    const closed = buildClosedMonth(
      {
        ...source,
        bills: {
          nearby: [],
          payments: source.bills.payments.map((payment, index) => ({
            ...payment,
            isPaid: index === 0,
          })),
        },
      },
      CLOSED_AT,
    );
    expect(closed.expenses.map(({ paid }) => paid)).toEqual([true, undefined]);
  });
});

describe("buildClosedMonth — Bills just outside the month (#1360)", () => {
  const nearby = {
    ...rent,
    date: "2027-01-01",
    due: "after" as const,
    id: "rent_2027-01-01",
    isInLedgerFigures: false,
  };
  const closeWith = (held: number) => {
    const source = makeSource({
      bills: { nearby: [nearby], payments: [rent] },
    });
    return buildClosedMonth(
      {
        ...source,
        outcome: {
          ...source.outcome,
          result: makeReconciliationResult({
            nearbyBills: {
              held: [{ amount: held, id: nearby.id }],
              stillToCome: 1900 - held,
            },
          }),
        },
      },
      CLOSED_AT,
    );
  };

  it("keeps them apart from the month's own", () => {
    const closed = closeWith(1900);
    expect(closed.expenses.map(({ id }) => id)).toEqual(["rent_2026-12-01"]);
    expect(closed.nearbyExpenses).toMatchObject([
      { amount: 1900, dueOn: "2027-01-01", id: "rent_2027-01-01" },
    ]);
    expect(closed.nearbyExpenses?.[0]).not.toHaveProperty("held");
  });

  it("keeps what it held of one still to come", () => {
    expect(closeWith(700).nearbyExpenses).toMatchObject([
      { amount: 1900, held: 700 },
    ]);
  });

  it("keeps no such list when there are none", () => {
    expect(buildClosedMonth(makeSource(), CLOSED_AT)).not.toHaveProperty(
      "nearbyExpenses",
    );
  });
});
