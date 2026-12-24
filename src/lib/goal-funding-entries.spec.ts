import { describe, expect, it } from "vitest";

import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { goalFundingEntries } from "@/lib/goal-funding-entries";
import { makeGoal, makeTransaction } from "@/lib/goal-funding-tests/fixtures";

const goal = makeGoal({ id: "trip" });
// A deposit for no one goal, shared among the goals.
const paycheck = makeTransaction({ amount: 1000, date: "2026-01-05" });

describe("goalFundingEntries", () => {
  it("lists the newest day first", () => {
    const entries = goalFundingEntries(
      goal,
      [
        { date: "2026-01-05", amount: 100 },
        { date: "2026-02-05", amount: 40 },
      ],
      [],
    );
    expect(entries.map((entry) => entry.date)).toEqual([
      "2026-02-05",
      "2026-01-05",
    ]);
  });

  it("calls a gain on a day with a shared deposit its share", () => {
    expect(
      goalFundingEntries(
        goal,
        [{ date: "2026-01-05", amount: 100 }],
        [paycheck],
      ),
    ).toEqual([{ amount: 100, date: "2026-01-05", kind: "share" }]);
  });

  it("calls a gain on a day with no deposit money the ledger freed", () => {
    // Another goal closing, say, gives its funding back to be shared.
    expect(
      goalFundingEntries(goal, [{ date: "2026-01-05", amount: 100 }], []),
    ).toEqual([{ amount: 100, date: "2026-01-05", kind: "ledger" }]);
  });

  it("names a deposit for the goal that day", () => {
    const earmark = makeTransaction({
      date: "2026-01-05",
      description: "Birthday money",
      goalId: "trip",
    });
    expect(
      goalFundingEntries(
        goal,
        [{ date: "2026-01-05", amount: 100 }],
        [earmark],
      ),
    ).toEqual([
      {
        amount: 100,
        date: "2026-01-05",
        description: "Birthday money",
        kind: "earmark",
      },
    ]);
  });

  it("splits a day's gain into the deposit for the goal and its share", () => {
    const earmark = makeTransaction({
      amount: 100,
      date: "2026-01-05",
      description: "Birthday money",
      goalId: "trip",
    });
    expect(
      goalFundingEntries(
        goal,
        [{ date: "2026-01-05", amount: 150 }],
        [earmark, paycheck],
      ),
    ).toEqual([
      {
        amount: 100,
        date: "2026-01-05",
        description: "Birthday money",
        kind: "earmark",
      },
      { amount: 50, date: "2026-01-05", kind: "share" },
    ]);
  });

  it("names a deposit for the goal only up to what the day gave it", () => {
    const earmark = makeTransaction({
      amount: 500,
      date: "2026-01-05",
      description: "Bonus",
      goalId: "trip",
    });
    expect(
      goalFundingEntries(
        goal,
        [{ date: "2026-01-05", amount: 300 }],
        [earmark],
      ),
    ).toEqual([
      {
        amount: 300,
        date: "2026-01-05",
        description: "Bonus",
        kind: "earmark",
      },
    ]);
  });

  it("counts a deposit for another goal as one to share", () => {
    const other = makeTransaction({ date: "2026-01-05", goalId: "roof" });
    expect(
      goalFundingEntries(goal, [{ date: "2026-01-05", amount: 100 }], [other]),
    ).toEqual([{ amount: 100, date: "2026-01-05", kind: "share" }]);
  });

  it("marks funding arriving with a move", () => {
    const transferIn = makeTransaction({
      date: "2026-01-05",
      goalId: "trip",
      transferId: "move-1",
    });
    expect(
      goalFundingEntries(
        goal,
        [{ date: "2026-01-05", amount: 100 }],
        [transferIn],
      )[0]?.kind,
    ).toBe("moved");
  });

  it("names a move only up to the funding it brought", () => {
    const transferIn = makeTransaction({
      amount: 60,
      date: "2026-01-05",
      goalId: "trip",
      transferId: "move-1",
    });
    expect(
      goalFundingEntries(
        goal,
        [{ date: "2026-01-05", amount: 100 }],
        [transferIn, paycheck],
      ),
    ).toEqual([
      { amount: 60, date: "2026-01-05", kind: "moved" },
      { amount: 40, date: "2026-01-05", kind: "share" },
    ]);
  });

  it("marks what was already saved on the day the goal was created", () => {
    const opened = makeGoal({
      id: "trip",
      createdAt: "2026-01-05",
      openingAmount: 250,
    });
    expect(
      goalFundingEntries(opened, [{ date: "2026-01-05", amount: 250 }], [])[0]
        ?.kind,
    ).toBe("opening");
  });

  it("names the opening amount only up to what it was", () => {
    const opened = makeGoal({
      id: "trip",
      createdAt: "2026-01-05",
      openingAmount: 250,
    });
    expect(
      goalFundingEntries(
        opened,
        [{ date: "2026-01-05", amount: 300 }],
        [paycheck],
      ),
    ).toEqual([
      { amount: 250, date: "2026-01-05", kind: "opening" },
      { amount: 50, date: "2026-01-05", kind: "share" },
    ]);
  });

  it("keeps the opening amount beside a deposit for the goal that day", () => {
    const opened = makeGoal({
      id: "trip",
      createdAt: "2026-01-05",
      openingAmount: 250,
    });
    const earmark = makeTransaction({
      amount: 100,
      date: "2026-01-05",
      description: "Birthday money",
      goalId: "trip",
    });
    expect(
      goalFundingEntries(
        opened,
        [{ date: "2026-01-05", amount: 350 }],
        [earmark],
      ).map((entry) => [entry.kind, entry.amount]),
    ).toEqual([
      ["earmark", 100],
      ["opening", 250],
    ]);
  });

  it("marks a loss as returned to the ledger", () => {
    const expense = makeTransaction({
      date: "2026-01-05",
      goalId: "trip",
      type: BudgetLedgerTransactionType.Expense,
    });
    expect(
      goalFundingEntries(
        goal,
        [{ date: "2026-01-05", amount: -30 }],
        [expense],
      ),
    ).toEqual([{ amount: -30, date: "2026-01-05", kind: "returned" }]);
  });
});
