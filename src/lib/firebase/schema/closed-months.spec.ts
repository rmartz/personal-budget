import { describe, expect, it } from "vitest";

import {
  closedMonthToFirebase,
  firebaseToClosedMonth,
} from "@/lib/firebase/schema/closed-months";
import { throughRtdb } from "@/lib/firebase/schema/fixtures";
import {
  makeClosedMonth,
  makeReconciliationResult,
  makeTradeBreakdown,
} from "@/lib/reconciliation/fixtures";

/** The paths of every undefined value in `value`, which RTDB refuses. */
function undefinedPaths(value: unknown, path = ""): string[] {
  if (value === undefined) return [path];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, v]) =>
    undefinedPaths(v, `${path}/${key}`),
  );
}

describe("closedMonthToFirebase", () => {
  it("reads back as the month it wrote", () => {
    const closed = makeClosedMonth();
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))),
    ).toEqual(closed);
  });

  it("reads back a month closed before the investment totals were stored", () => {
    const older = {
      ...makeReconciliationResult(),
      holdingsTotal: undefined,
      ledgerInvestedTotal: undefined,
    };
    const closed = makeClosedMonth();
    const stored = throughRtdb(
      closedMonthToFirebase({
        ...closed,
        outcome: { ...closed.outcome, result: older },
      }),
    );
    expect(firebaseToClosedMonth(stored).outcome.result).toEqual(older);
  });

  it("reads back the deposits scheduled when it closed (#1359)", () => {
    const result = {
      ...makeReconciliationResult(),
      scheduledDeposits: { amount: 1500, notCovered: 600 },
      trade: makeTradeBreakdown({
        scheduledDeposits: 1500,
        scheduledToInvest: 300,
      }),
    };
    const closed = makeClosedMonth();
    const stored = throughRtdb(
      closedMonthToFirebase({
        ...closed,
        outcome: { ...closed.outcome, result },
      }),
    );
    expect(firebaseToClosedMonth(stored).outcome.result).toEqual(result);
  });

  it("reads back the Bills just outside the month (#1360)", () => {
    const closed = makeClosedMonth();
    const withNearby = {
      ...closed,
      nearbyExpenses: [
        {
          amount: 1900,
          billId: "rent",
          dueOn: "2026-12-01",
          estimated: false,
          id: "rent_2026-12-01",
          name: "Rent",
        },
      ],
      outcome: {
        ...closed.outcome,
        result: {
          ...makeReconciliationResult(),
          nearbyBills: {
            held: [{ amount: 700, id: "rent_2026-12-01", invested: 500 }],
            invested: 500,
            notCovered: 700,
          },
          trade: makeTradeBreakdown({ nearbyBills: 1200 }),
        },
      },
    };
    const stored = throughRtdb(closedMonthToFirebase(withNearby));
    expect(firebaseToClosedMonth(stored)).toEqual(withNearby);
  });

  it("reads back the Ledger money not invested (#1368)", () => {
    const result = {
      ...makeReconciliationResult(),
      trade: makeTradeBreakdown({ notInvested: 800, saleAlreadyInCash: 200 }),
    };
    const closed = makeClosedMonth();
    const stored = throughRtdb(
      closedMonthToFirebase({
        ...closed,
        outcome: { ...closed.outcome, result },
      }),
    );
    expect(firebaseToClosedMonth(stored).outcome.result).toEqual(result);
  });

  it("reads back a month that closed without a result", () => {
    const closed = makeClosedMonth({
      outcome: {
        completeness: { isComplete: false, missingAccountIds: ["account-a"] },
        estimatedExpenseIds: [],
        holdingsNeeded: false,
        missingCardIds: [],
        missingHoldingIds: [],
        result: undefined,
      },
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))),
    ).toEqual(closed);
  });

  it("writes no undefined value for a month without ledgers", () => {
    const closed = makeClosedMonth();
    const result = makeReconciliationResult({
      trade: makeTradeBreakdown({ ledgerTarget: undefined }),
    });
    expect(
      undefinedPaths(
        closedMonthToFirebase({
          ...closed,
          outcome: { ...closed.outcome, result },
        }),
      ),
    ).toEqual([]);
  });

  it("writes no undefined value for a month without a result", () => {
    const closed = makeClosedMonth();
    expect(
      undefinedPaths(
        closedMonthToFirebase({
          ...closed,
          outcome: { ...closed.outcome, result: undefined },
        }),
      ),
    ).toEqual([]);
  });

  it("writes no undefined value for an account without a balance", () => {
    const written = closedMonthToFirebase(
      makeClosedMonth({ accounts: [{ id: "account-a", name: "Checking" }] }),
    );
    expect(written.accounts?.[0]).toEqual({
      id: "account-a",
      name: "Checking",
    });
  });

  it("stores the estimated flag only on an estimated bill", () => {
    expect(closedMonthToFirebase(makeClosedMonth()).expenses).toEqual([
      { amount: 1900, id: "rent", name: "Rent" },
      { amount: 95, estimated: true, id: "electric", name: "Electric" },
    ]);
  });
});

describe("a closed month's Bills (#1291)", () => {
  const payment = {
    amount: 1900,
    billId: "rent",
    dueOn: "2027-01-15",
    estimated: false,
    id: "rent_2027-01-15",
    ledgerId: "home",
    name: "Rent",
  };

  it("reads back the month's payments, and which were paid (#1352)", () => {
    const closed = makeClosedMonth({
      expenses: [
        payment,
        { ...payment, id: "rent_2027-01-01", paid: true },
        { ...payment, held: true, id: "gas_2027-01-02", paid: true },
      ],
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))),
    ).toEqual(closed);
  });

  it("reads the amounts of a month closed before Bills had Ledgers as stored", () => {
    const stored = {
      ...(throughRtdb(closedMonthToFirebase(makeClosedMonth())) as object),
      expenses: [
        { amount: 1750, id: "rent", name: "Rent" },
        { amount: 110, estimated: true, id: "electric", name: "Electric" },
      ],
    };
    expect(firebaseToClosedMonth(stored).expenses).toEqual([
      { amount: 1750, estimated: false, id: "rent", name: "Rent" },
      { amount: 110, estimated: true, id: "electric", name: "Electric" },
    ]);
  });
});

describe("firebaseToClosedMonth", () => {
  it("reads lists RTDB dropped as empty", () => {
    const stored = throughRtdb(
      closedMonthToFirebase(
        makeClosedMonth({ cards: [], expenses: [], holdings: [] }),
      ),
    );
    expect(firebaseToClosedMonth(stored).cards).toEqual([]);
  });

  it("reads a month closed before account targets without them", () => {
    const result = firebaseToClosedMonth(
      throughRtdb(closedMonthToFirebase(makeClosedMonth())),
    ).outcome.result;
    expect(result?.accountTransfers).toBeUndefined();
  });

  it("reads back an empty list of account transfers", () => {
    const closed = makeClosedMonth({
      outcome: {
        ...makeClosedMonth().outcome,
        result: makeReconciliationResult({
          accountTargets: [
            {
              accountId: "account-a",
              float: 1000,
              holds: 0,
              pays: 800,
              target: 1800,
            },
          ],
          accountTransfers: [],
          primaryAccountId: "account-a",
          primaryInferred: true,
          tradeAccountId: "account-a",
        }),
      },
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))),
    ).toEqual(closed);
  });

  it("keeps the trade by settlement account", () => {
    const closed = makeClosedMonth({
      outcome: {
        ...makeClosedMonth().outcome,
        result: makeReconciliationResult({
          tradeSettlements: [
            { accountId: "account-a", amount: 400 },
            { accountId: "account-b", amount: 200 },
          ],
        }),
      },
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))).outcome
        .result?.tradeSettlements,
    ).toEqual([
      { accountId: "account-a", amount: 400 },
      { accountId: "account-b", amount: 200 },
    ]);
  });

  it("keeps a sale's split by holding", () => {
    const closed = makeClosedMonth({
      outcome: {
        ...makeClosedMonth().outcome,
        result: makeReconciliationResult({
          holdingAllocations: [],
          holdingSales: [{ accountId: "holding-a", allocatedAmount: 250 }],
          recommendedInvestment: -250,
        }),
      },
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))).outcome
        .result?.holdingSales,
    ).toEqual([{ accountId: "holding-a", allocatedAmount: 250 }]);
  });

  it("keeps the recorded trades the cash didn't include (#1210)", () => {
    const closed = makeClosedMonth({
      outcome: {
        ...makeClosedMonth().outcome,
        result: makeReconciliationResult({
          recordedSettlements: [{ accountId: "savings", amount: -400 }],
        }),
      },
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))).outcome
        .result?.recordedSettlements,
    ).toEqual([{ accountId: "savings", amount: -400 }]);
  });

  it("keeps the recorded trades the holdings didn't include (#1210)", () => {
    const closed = makeClosedMonth({
      outcome: {
        ...makeClosedMonth().outcome,
        result: makeReconciliationResult({
          recordedHoldingTrades: [{ amount: -250, holdingId: "bonds" }],
        }),
      },
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))).outcome
        .result?.recordedHoldingTrades,
    ).toEqual([{ amount: -250, holdingId: "bonds" }]);
  });

  it("reads a month closed before the sale split with no split", () => {
    const closed = makeClosedMonth();
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))).outcome
        .result?.holdingSales,
    ).toBeUndefined();
  });

  it("refuses a snapshot without its outcome", () => {
    expect(() =>
      firebaseToClosedMonth({
        ...closedMonthToFirebase(makeClosedMonth()),
        outcome: undefined,
      }),
    ).toThrow();
  });
});
