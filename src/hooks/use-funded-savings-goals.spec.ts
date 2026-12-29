import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

const reads = vi.hoisted(() => ({
  goals: {},
  transactions: {},
}));

vi.mock("@/hooks/use-savings-goals", () => ({
  useSavingsGoals: () => reads.goals,
}));
vi.mock("@/hooks/use-transactions", () => ({
  useTransactions: () => reads.transactions,
}));

import { useFundedSavingsGoals } from "@/hooks/use-funded-savings-goals";

const ready = { isLoading: false, error: undefined };
const goal = {
  id: "goal-1",
  ledgerId: "ledger-1",
  name: "Trip",
  targetAmount: 1000,
  priority: 1,
  kind: "multi",
  purchases: [],
  closedPeriods: [],
};
const deposit = {
  id: "tx-1",
  ledgerId: "ledger-1",
  type: BudgetLedgerTransactionType.Deposit,
  date: "2026-01-05",
  amount: 250,
  description: "Pay",
  createdAt: new Date("2026-01-05T12:00:00.000Z"),
  order: "V",
};

afterEach(() => {
  cleanup();
});

describe("useFundedSavingsGoals", () => {
  it("derives each goal's funding from the ledger's transactions", () => {
    reads.goals = { savingsGoals: [goal], ...ready };
    reads.transactions = { transactions: [deposit], ...ready };
    const { result } = renderHook(() =>
      useFundedSavingsGoals("uid-1", "ledger-1"),
    );
    expect(result.current.savingsGoals[0]?.fundedAmount).toBe(250);
  });

  it("dates each open goal from the ledger's deposits (#1067)", () => {
    reads.goals = { savingsGoals: [goal], ...ready };
    reads.transactions = { transactions: [deposit], ...ready };
    const { result } = renderHook(() =>
      useFundedSavingsGoals("uid-1", "ledger-1"),
    );
    expect(result.current.goalEtas.get("goal-1")?.kind).toBe("eta");
  });

  describe("with a deposit dated after today (#1157)", () => {
    const scheduled = { ...deposit, id: "tx-later", date: "2026-02-01" };

    afterEach(() => {
      vi.useRealTimers();
    });

    // The browser's local today is the cutoff, so these are local times.
    function fundedOn(now: Date) {
      vi.useFakeTimers({ now, toFake: ["Date"] });
      reads.goals = { savingsGoals: [goal], ...ready };
      reads.transactions = { transactions: [deposit, scheduled], ...ready };
      const { result } = renderHook(() =>
        useFundedSavingsGoals("uid-1", "ledger-1"),
      );
      return result.current.savingsGoals[0]?.fundedAmount;
    }

    it("leaves it out of the funding before its date", () => {
      expect(fundedOn(new Date(2026, 0, 31, 23, 30))).toBe(250);
    });

    it("funds from it on its date, by the browser's clock", () => {
      expect(fundedOn(new Date(2026, 1, 1, 0, 30))).toBe(500);
    });

    it("gives it apart from the posted transactions", () => {
      vi.useFakeTimers({
        now: new Date(2026, 0, 31, 23, 30),
        toFake: ["Date"],
      });
      reads.goals = { savingsGoals: [goal], ...ready };
      reads.transactions = { transactions: [deposit, scheduled], ...ready };
      const { result } = renderHook(() =>
        useFundedSavingsGoals("uid-1", "ledger-1"),
      );
      expect([result.current.posted, result.current.scheduled]).toEqual([
        [deposit],
        [scheduled],
      ]);
    });
  });

  it("reports the money the ledger has free", () => {
    reads.goals = { savingsGoals: [{ ...goal, targetAmount: 100 }], ...ready };
    reads.transactions = { transactions: [deposit], ...ready };
    const { result } = renderHook(() =>
      useFundedSavingsGoals("uid-1", "ledger-1"),
    );
    expect(result.current.available).toBe(150);
  });

  it("leaves out what an overspent goal owes", () => {
    // The $250 deposit funds the goal; its $400 purchase leaves it owing $150.
    const purchase = {
      ...deposit,
      id: "tx-2",
      type: BudgetLedgerTransactionType.Expense,
      date: "2026-01-06",
      amount: 400,
      description: "Flights",
      goalId: "goal-1",
      order: "W",
    };
    reads.goals = { savingsGoals: [goal], ...ready };
    reads.transactions = { transactions: [deposit, purchase], ...ready };
    const { result } = renderHook(() =>
      useFundedSavingsGoals("uid-1", "ledger-1"),
    );
    expect(result.current.available).toBe(-150);
  });

  // Each case would otherwise report $150: the deposit is $250 and the
  // goal takes $100.
  const smallGoal = { ...goal, targetAmount: 100 };
  const gated = {
    "the goals load": {
      goals: { savingsGoals: [smallGoal], ...ready, isLoading: true },
      transactions: { transactions: [deposit], ...ready },
    },
    "the transactions load": {
      goals: { savingsGoals: [smallGoal], ...ready },
      transactions: { transactions: [deposit], ...ready, isLoading: true },
    },
    "the goals fail to read": {
      goals: { savingsGoals: [smallGoal], ...ready, error: new Error("x") },
      transactions: { transactions: [deposit], ...ready },
    },
    "the transactions fail to read": {
      goals: { savingsGoals: [smallGoal], ...ready },
      transactions: {
        transactions: [deposit],
        ...ready,
        error: new Error("x"),
      },
    },
    "a goal couldn't be read": {
      goals: { savingsGoals: [smallGoal], ...ready, hasUnreadable: true },
      transactions: { transactions: [deposit], ...ready },
    },
    "a transaction couldn't be read": {
      goals: { savingsGoals: [smallGoal], ...ready },
      transactions: { transactions: [deposit], ...ready, hasUnreadable: true },
    },
  };

  for (const [when, read] of Object.entries(gated)) {
    it(`can't say what the ledger has free while ${when}`, () => {
      reads.goals = read.goals;
      reads.transactions = read.transactions;
      const { result } = renderHook(() =>
        useFundedSavingsGoals("uid-1", "ledger-1"),
      );
      expect(result.current.available).toBeUndefined();
    });
  }

  it("is loading while the transactions are", () => {
    reads.goals = { savingsGoals: [goal], ...ready };
    reads.transactions = { transactions: [], ...ready, isLoading: true };
    const { result } = renderHook(() =>
      useFundedSavingsGoals("uid-1", "ledger-1"),
    );
    expect(result.current.isLoading).toBe(true);
  });

  it("reports an error reading the transactions", () => {
    const error = new Error("denied");
    reads.goals = { savingsGoals: [goal], ...ready };
    reads.transactions = { transactions: [], isLoading: false, error };
    const { result } = renderHook(() =>
      useFundedSavingsGoals("uid-1", "ledger-1"),
    );
    expect(result.current.error).toBe(error);
  });
});
