import { describe, expect, it } from "vitest";

import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  buildClosedMonth,
  type ClosedMonthSource,
} from "@/lib/reconciliation/closed-month";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

const CLOSED_AT = new Date("2026-12-01T12:00:00.000Z");

const rent = {
  ...makeBillPayment({ amount: 1900, isFixed: true }),
  accountId: "a1",
};
const electric = {
  ...makeBillPayment({
    amount: 95,
    billId: "electric",
    date: "2026-12-20",
    estimated: true,
    id: "electric_2026-12-20",
    isPosted: false,
    name: "Electric",
  }),
  accountId: "a1",
};

function makeSource(
  overrides: Partial<ClosedMonthSource> = {},
): ClosedMonthSource {
  return {
    accounts: [
      { id: "a1", name: "Checking", tier: ReconciliationAccountTier.ShortTerm },
    ],
    bills: [rent, electric],
    cards: [{ id: "card-a", name: "Rewards Card" }],
    entries: {
      accountBalances: { a1: 5000 },
      alreadyInvestedThisMonth: 130,
      cardBalances: { "card-a": { statementBalance: 480 } },
      cashEnteredOn: {},
      holdingBalances: {},
    },
    holdings: [{ id: "h1", name: "Index Fund", targetPercent: 100 }],
    month: "2026-12",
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

  it("says why it didn't count one of the month's payments", () => {
    const closed = buildClosedMonth(
      makeSource({ bills: [{ ...rent, uncounted: "inBalance" }, electric] }),
      CLOSED_AT,
    );
    expect(closed.expenses.map(({ uncounted }) => uncounted)).toEqual([
      "inBalance",
      undefined,
    ]);
  });

  it("keeps the counted payments of other months apart", () => {
    const at = (date: string, uncounted?: "notCovered") => ({
      ...rent,
      date,
      id: date,
      ...(uncounted !== undefined ? { uncounted } : {}),
    });
    const closed = buildClosedMonth(
      makeSource({
        bills: [
          at("2026-11-30"),
          at("2026-12-01"),
          at("2027-01-01"),
          at("2027-02-01", "notCovered"),
        ],
      }),
      CLOSED_AT,
    );
    expect(closed.expenses.map(({ id }) => id)).toEqual(["2026-12-01"]);
    expect(closed.otherMonthExpenses.map(({ id }) => id)).toEqual([
      "2026-11-30",
      "2027-01-01",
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
});
