import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerTransaction,
  budgetLedgerTransactionToFirebase,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
} from "@/lib/firebase/schema/savings-goals";
import { deleteLedgerRecordIn, withGoalDeleted } from "@/lib/goal-delete";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const TODAY = "2026-03-12";
const NOW = new Date("2026-03-12T12:00:00Z");
const fuel = makeGoal({ id: "fuel", priority: 1, refills: true });
const roof = makeGoal({ id: "roof", priority: 2 });

describe("withGoalDeleted", () => {
  it("keeps a deleted budget, hidden, by default", () => {
    const deleted = withGoalDeleted([fuel, roof], "fuel", TODAY).find(
      (goal) => goal.id === "fuel",
    );
    expect(deleted?.deletedAt).toBe(TODAY);
  });

  it("removes a budget outright when asked (#1068)", () => {
    const ids = withGoalDeleted([fuel, roof], "fuel", TODAY, {
      removeIfNew: true,
    }).map((goal) => goal.id);
    expect(ids).toEqual(["roof"]);
  });

  it("never removes a goal outright", () => {
    const deleted = withGoalDeleted([fuel, roof], "roof", TODAY, {
      removeIfNew: true,
    }).find((goal) => goal.id === "roof");
    expect(deleted?.deletedAt).toBe(TODAY);
  });

  it("removes a goal created with money already saved (#849)", () => {
    const saved = makeGoal({ id: "roof", priority: 2, openingAmount: 300 });
    const ids = withGoalDeleted([fuel, saved], "roof", TODAY, {
      removeIfNew: true,
    }).map((goal) => goal.id);
    expect(ids).toEqual(["fuel"]);
  });

  it("closes up the priorities of the goals left open", () => {
    const left = withGoalDeleted([fuel, roof], "fuel", TODAY, {
      removeIfNew: true,
    });
    expect(left.map((goal) => goal.priority)).toEqual([1]);
  });
});

describe("deleteLedgerRecordIn", () => {
  const budget = makeGoal({
    id: "fuel",
    priority: 1,
    refills: true,
    createdAt: "2026-03-10",
  });

  /** The ids stored after deleting "fuel" from a ledger holding these. */
  function storedAfterDelete(
    records: BudgetLedgerSavingsGoal[],
    transactions: BudgetLedgerTransaction[],
    unreadable: Record<string, unknown> = {},
  ) {
    const data = deleteLedgerRecordIn(
      {
        budgetLedgerSavingsGoals: {
          ledger: Object.fromEntries(
            records.map((r) => [r.id, budgetLedgerSavingsGoalToFirebase(r)]),
          ),
        },
        budgetLedgerTransactions: {
          ledger: {
            ...unreadable,
            ...Object.fromEntries(
              transactions.map((tx) => [
                tx.id,
                budgetLedgerTransactionToFirebase(tx),
              ]),
            ),
          },
        },
      },
      "ledger",
      "fuel",
      TODAY,
      NOW,
    );
    return Object.keys(data?.budgetLedgerSavingsGoals?.["ledger"] ?? {});
  }

  it("removes a budget no transaction names outright", () => {
    expect(
      storedAfterDelete([budget, roof], [makeDeposit("2026-03-10", 100)]),
    ).toEqual(["roof"]);
  });

  it("keeps a budget spent from, hidden", () => {
    expect(
      storedAfterDelete(
        [budget, roof],
        [makeExpense("2026-03-11", 20, { goalId: "fuel" })],
      ),
    ).toContain("fuel");
  });

  it("keeps a budget a deposit is earmarked for", () => {
    expect(
      storedAfterDelete(
        [budget, roof],
        [makeDeposit("2026-03-11", 20, { goalId: "fuel" })],
      ),
    ).toContain("fuel");
  });

  it("keeps a budget when a goal moved out since it was created", () => {
    const movedOut = makeGoal({
      id: "left",
      movedGoalId: "trip",
      closedAt: "2026-03-11",
      deletedAt: "2026-03-11",
    });
    expect(storedAfterDelete([budget, roof, movedOut], [])).toContain("fuel");
  });

  it("removes it when every move out came before it", () => {
    const movedOut = makeGoal({
      id: "left",
      movedGoalId: "trip",
      closedAt: "2026-03-01",
      deletedAt: "2026-03-01",
    });
    expect(storedAfterDelete([budget, roof, movedOut], [])).not.toContain(
      "fuel",
    );
  });

  it("keeps it when a transaction can't be read", () => {
    expect(
      storedAfterDelete([budget, roof], [], { bad: { amount: "unreadable" } }),
    ).toContain("fuel");
  });

  it("keeps a budget created in a month that has closed", () => {
    const lastMonth = { ...budget, createdAt: "2026-02-27" };
    expect(storedAfterDelete([lastMonth, roof], [])).toContain("fuel");
  });

  it("keeps a budget saved before it had a creation day", () => {
    const legacy = { ...budget, createdAt: undefined };
    expect(storedAfterDelete([legacy, roof], [])).toContain("fuel");
  });

  it("keeps a budget whose month the server has closed already", () => {
    const data = deleteLedgerRecordIn(
      {
        budgetLedgerSavingsGoals: {
          ledger: {
            fuel: budgetLedgerSavingsGoalToFirebase(budget),
            roof: budgetLedgerSavingsGoalToFirebase(roof),
          },
        },
        reconciliations: { "2026-03": { closed: {} } },
      },
      "ledger",
      "fuel",
      TODAY,
      NOW,
    );
    expect(
      Object.keys(data?.budgetLedgerSavingsGoals?.["ledger"] ?? {}),
    ).toContain("fuel");
  });

  // #849: a goal created with "Already saved" goes as a new budget does.
  it("removes a goal created with money already saved outright", () => {
    const saved = makeGoal({
      id: "fuel",
      priority: 1,
      openingAmount: 200,
      createdAt: "2026-03-10",
    });
    expect(
      storedAfterDelete([saved, roof], [makeDeposit("2026-03-10", 100)]),
    ).toEqual(["roof"]);
  });

  it("keeps a goal created with nothing saved, hidden", () => {
    const plain = makeGoal({
      id: "fuel",
      priority: 1,
      createdAt: "2026-03-10",
    });
    expect(storedAfterDelete([plain, roof], [])).toContain("fuel");
  });
});

describe("deleteLedgerRecordIn for a Bill", () => {
  it("drops its payments still to post and keeps the posted one", () => {
    const bill = makeGoal({ id: "phone", priority: 1, refills: true });
    const payments = [
      makeExpense("2026-03-01", 60, {
        billDueOn: "2026-03-01",
        goalId: "phone",
      }),
      makeExpense("2026-04-01", 60, {
        billDueOn: "2026-04-01",
        goalId: "phone",
      }),
    ];
    const data = deleteLedgerRecordIn(
      {
        budgetLedgerSavingsGoals: {
          ledger: { phone: budgetLedgerSavingsGoalToFirebase(bill) },
        },
        budgetLedgerTransactions: {
          ledger: Object.fromEntries(
            payments.map((tx) => [
              tx.id,
              budgetLedgerTransactionToFirebase(tx),
            ]),
          ),
        },
      },
      "ledger",
      "phone",
      TODAY,
      NOW,
    );
    expect(
      Object.values(data?.budgetLedgerTransactions?.["ledger"] ?? {}).map(
        (tx) => (tx as { date: string }).date,
      ),
    ).toEqual(["2026-03-01"]);
  });
});
