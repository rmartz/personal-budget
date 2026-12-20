import { describe, expect, it } from "vitest";

import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { moveGoalWithFunding } from "@/lib/goal-move-with-funding";
import type { StoredUserData } from "@/lib/user-data";

function makeStoredDeposit(date: string, goalId?: string) {
  return {
    type: "deposit" as const,
    date,
    amount: 300,
    description: "Gift",
    createdAt: `${date}T12:00:00.000Z`,
    order: "V",
    ...(goalId !== undefined ? { goalId } : {}),
  };
}

type StoredDeposit = ReturnType<typeof makeStoredDeposit>;

/** Ledger "home", whose roof outranks its bike, and the empty ledger "away". */
function makeUserData(deposits: Record<string, StoredDeposit>): StoredUserData {
  const goal = { targetAmount: 800, createdAt: "2026-01-01" };
  return {
    budgetLedgerSavingsGoals: {
      home: {
        roof: { ...goal, name: "Roof", priority: 1 },
        bike: { ...goal, name: "Bike", priority: 2 },
      },
    },
    budgetLedgerTransactions: { home: deposits },
  };
}

function moveBike(
  data: StoredUserData,
  fromLedgerId: string,
  toLedgerId: string,
  movedAt: string,
): StoredUserData {
  const result = moveGoalWithFunding(data, {
    goalId: "bike",
    movedAt,
    tombstoneId: `bike-left-${fromLedgerId}-${movedAt}`,
    transferOutId: `out-of-${fromLedgerId}`,
    transferInId: `in-to-${toLedgerId}`,
    now: new Date(`${movedAt}T12:00:00.000Z`),
    fromLedgerId,
    toLedgerId,
    name: "Bike",
    targetAmount: 800,
  });
  if (!result.ok) throw new Error(result.reason);
  return result.data;
}

const leave = (data: StoredUserData) =>
  moveBike(data, "home", "away", "2026-02-01");
const comeBack = (data: StoredUserData) =>
  moveBike(data, "away", "home", "2026-03-01");

function withDeposit(
  data: StoredUserData,
  id: string,
  deposit: StoredDeposit,
): StoredUserData {
  const transactions = data.budgetLedgerTransactions ?? {};
  return {
    ...data,
    budgetLedgerTransactions: {
      ...transactions,
      home: { ...transactions["home"], [id]: deposit },
    },
  };
}

function fundedAtHome(data: StoredUserData): Record<string, number> {
  return computeLedgerGoalFunding(
    parseCollection(
      "budgetLedgerSavingsGoals/home",
      data.budgetLedgerSavingsGoals?.["home"],
      (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, "home", entry),
    ),
    parseCollection(
      "budgetLedgerTransactions/home",
      data.budgetLedgerTransactions?.["home"],
      (id, entry) => firebaseToBudgetLedgerTransaction(id, "home", entry),
    ),
  ).funded;
}

describe("moveGoalWithFunding — a goal leaving with an earmarked deposit", () => {
  const left = leave(
    makeUserData({ gift: makeStoredDeposit("2026-01-05", "bike") }),
  );

  it("moves the earmarked funding with the goal", () => {
    expect(
      left.budgetLedgerTransactions?.["away"]?.["in-to-away"],
    ).toMatchObject({ amount: 300 });
  });

  it("leaves the old ledger's other goals as they were", () => {
    expect(fundedAtHome(left)).toEqual({
      roof: 0,
      "bike-left-home-2026-02-01": 300,
    });
  });

  it("points the earmark at the record left behind", () => {
    expect(left.budgetLedgerTransactions?.["home"]?.["gift"]).toMatchObject({
      goalId: "bike-left-home-2026-02-01",
    });
  });

  it("does so even when there is no funding to move", () => {
    const data = makeUserData({
      gift: makeStoredDeposit("2026-01-05", "bike"),
    });
    const bike = data.budgetLedgerSavingsGoals?.["home"]?.["bike"];
    if (bike === undefined) throw new Error("no bike");
    bike.closedAt = "2026-01-10";
    expect(
      leave(data).budgetLedgerTransactions?.["home"]?.["gift"],
    ).toMatchObject({ goalId: "bike-left-home-2026-02-01" });
  });
});

describe("moveGoalWithFunding — a goal with earmarks coming back", () => {
  it("brings back exactly the funding it left with", () => {
    const data = makeUserData({
      gift: makeStoredDeposit("2026-01-05", "bike"),
    });
    expect(fundedAtHome(comeBack(leave(data)))).toEqual({
      roof: 0,
      "bike-left-home-2026-02-01": 300,
      bike: 300,
    });
  });

  it("leaves shared an earmark dated while it was away", () => {
    const left = withDeposit(
      leave(makeUserData({})),
      "gift",
      makeStoredDeposit("2026-02-10", "bike"),
    );
    expect(fundedAtHome(comeBack(left))).toMatchObject({ roof: 300, bike: 0 });
  });

  it("takes an earmark recorded before it left and dated after it is back", () => {
    const data = makeUserData({
      gift: makeStoredDeposit("2026-03-15", "bike"),
    });
    expect(fundedAtHome(comeBack(leave(data)))).toMatchObject({
      roof: 0,
      bike: 300,
    });
  });

  it("leaves a deposit from its earlier stay, earmarked since it came back, to that stay", () => {
    // It left with its share of the gift, so funding it again would count
    // the money twice.
    const back = comeBack(
      leave(makeUserData({ gift: makeStoredDeposit("2026-01-05") })),
    );
    const earmarked = withDeposit(
      back,
      "gift",
      makeStoredDeposit("2026-01-05", "bike"),
    );
    expect(fundedAtHome(earmarked)).toEqual(fundedAtHome(back));
  });

  it("isn't funded twice by an earmark it already left with", () => {
    const back = comeBack(
      leave(makeUserData({ gift: makeStoredDeposit("2026-01-05", "bike") })),
    );
    const repicked = withDeposit(
      back,
      "gift",
      makeStoredDeposit("2026-01-05", "bike"),
    );
    expect(fundedAtHome(repicked)).toEqual(fundedAtHome(back));
  });

  it.each(["2026-02-10", "2026-03-15"])(
    "takes the whole of a deposit from %s earmarked since it came back",
    (date) => {
      const back = comeBack(
        leave(makeUserData({ gift: makeStoredDeposit(date) })),
      );
      const earmarked = withDeposit(
        back,
        "gift",
        makeStoredDeposit(date, "bike"),
      );
      // Shared, the roof would have taken some of it.
      expect(fundedAtHome(earmarked)["roof"]).toBe(0);
    },
  );
});

describe("moveGoalWithFunding — earmarks across several moves", () => {
  it("leaves a same-day deposit, earmarked since a same-day return, to the first stay", () => {
    const back = moveBike(
      moveBike(
        makeUserData({ gift: makeStoredDeposit("2026-02-01") }),
        "home",
        "away",
        "2026-02-01",
      ),
      "away",
      "home",
      "2026-02-01",
    );
    const earmarked = withDeposit(
      back,
      "gift",
      makeStoredDeposit("2026-02-01", "bike"),
    );
    expect(fundedAtHome(earmarked)).toEqual(fundedAtHome(back));
  });

  it("keeps an earmark with the earlier stay it funds when the goal leaves again", () => {
    const back = comeBack(
      leave(makeUserData({ gift: makeStoredDeposit("2026-01-05") })),
    );
    const earmarked = withDeposit(
      back,
      "gift",
      makeStoredDeposit("2026-01-05", "bike"),
    );
    const leftAgain = moveBike(earmarked, "home", "away", "2026-04-01");
    expect(
      leftAgain.budgetLedgerTransactions?.["home"]?.["gift"],
    ).toMatchObject({ goalId: "bike-left-home-2026-02-01" });
  });
});
