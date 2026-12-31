import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const movies = makeGoal({
  id: "movies",
  priority: 2,
  targetAmount: 100,
  monthlyAmount: 60,
  refills: true,
});
const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 10_000 });

describe("computeLedgerGoalFunding — budget allowances (#759)", () => {
  it("collects its monthly amount ahead of the goals", () => {
    // The budget ranks below the roof, yet collects first: $60 for January,
    // which it was short (#1156), and $60 for February. Neither counts
    // towards its $100 carryover cap.
    const { funded } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 200)],
    );
    expect(funded).toEqual({ movies: 120, roof: 80 });
  });

  it("records what it collected apart from what reached the goals", () => {
    const { budgetInflows, inflows } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 200)],
    );
    expect({ budgetInflows, inflows }).toEqual({
      budgetInflows: [{ amount: 120, date: "2026-01-05" }],
      inflows: [{ amount: 80, date: "2026-01-05" }],
    });
  });

  it("records none of what it collected from an earmark's rest", () => {
    const italy = makeGoal({ id: "italy", priority: 3, targetAmount: 50 });
    const { budgetInflows } = computeLedgerGoalFunding(
      [movies, roof, italy],
      [makeEarmark("italy", "2026-01-05", 300)],
    );
    expect(budgetInflows).toEqual([]);
  });

  it("records only what it collected of the day's plain deposits", () => {
    // Of the $60 it collects that day, only the $20 deposit counts.
    const italy = makeGoal({ id: "italy", priority: 3, targetAmount: 50 });
    const { budgetInflows } = computeLedgerGoalFunding(
      [movies, roof, italy],
      [makeEarmark("italy", "2026-01-05", 300), makeDeposit("2026-01-05", 20)],
    );
    expect(budgetInflows).toEqual([{ amount: 20, date: "2026-01-05" }]);
  });

  it("counts every plain deposit once on a day that holds money and has an earmark", () => {
    // The closed trip owes $60, so money is held for it; on Feb 5 the budget
    // takes $10 and $60 is held. Each plain dollar counts once in all.
    const trip = makeGoal({
      id: "trip",
      priority: 2,
      targetAmount: 100,
      closedAt: "2026-01-03",
    });
    const late = { createdAt: "2026-02-01" };
    const italy = makeGoal({ id: "italy", priority: 3, targetAmount: 50 });
    const { budgetInflows, inflows } = computeLedgerGoalFunding(
      [trip, { ...roof, ...late }, { ...movies, ...late }, italy],
      [
        makeDeposit("2026-01-02", 100),
        makeGoalPurchase("trip", "2026-01-03", 160),
        makeEarmark("italy", "2026-02-05", 100),
        makeDeposit("2026-02-05", 20),
        makeDeposit("2026-04-05", 30),
        makeDeposit("2026-06-05", 1000),
      ],
    );
    const total = [...inflows, ...budgetInflows].reduce(
      (sum, { amount }) => sum + amount,
      0,
    );
    expect(total).toBe(1150);
  });

  it("collects nothing more once it has this month's and next month's amounts", () => {
    // $60 for January and $40 for February on the 5th, then February's last
    // $20 on the 20th.
    const { funded } = computeLedgerGoalFunding(
      [{ ...movies, targetAmount: 1000 }, roof],
      [makeDeposit("2026-01-05", 100), makeDeposit("2026-01-20", 100)],
    );
    expect(funded).toEqual({ movies: 120, roof: 80 });
  });

  it("collects again from the next month's deposits", () => {
    // $60 for January and $40 for February from January's deposit. January's
    // unspent $60 carries over, within its $100 carryover cap, so February's
    // deposit makes up February's other $20 and collects March's $60.
    const { collected, funded } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 100), makeDeposit("2026-02-05", 100)],
    );
    expect({ collected, funded }).toEqual({
      collected: {
        movies: [
          { amount: 60, month: "2026-01" },
          { amount: 60, month: "2026-02" },
          { amount: 60, month: "2026-03" },
        ],
      },
      funded: { movies: 180, roof: 20 },
    });
  });

  it("repays an overspend through its collection", () => {
    // $60 for January, $80 spent. February carries nothing in, so its deposit
    // collects $60 for February and $60 for March, up to the $100 it can
    // take: that repays the $20 and leaves $80.
    const { funded, owed } = computeLedgerGoalFunding(
      [movies, roof],
      [
        makeDeposit("2026-01-05", 60),
        makeGoalPurchase("movies", "2026-01-20", 80),
        makeDeposit("2026-02-05", 100),
      ],
    );
    expect({ funded, owed }).toEqual({
      funded: { movies: 160, roof: 0 },
      owed: {},
    });
  });

  it("holds nothing back for its own overspending", () => {
    // It owes $20; a $10 deposit is all collected, none held.
    const { owed, unassigned } = computeLedgerGoalFunding(
      [movies, roof],
      [
        makeDeposit("2026-01-05", 60),
        makeGoalPurchase("movies", "2026-01-20", 80),
        makeDeposit("2026-02-05", 10),
      ],
    );
    expect({ owed, unassigned }).toEqual({
      owed: { movies: 10 },
      unassigned: 0,
    });
  });

  it("collects only after the goals' overspending is held for", () => {
    // The roof owes $100, so the whole $100 deposit is held.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [movies, roof],
      [
        makeGoalPurchase("roof", "2026-01-02", 100),
        makeDeposit("2026-01-05", 100),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { movies: 0, roof: 0 },
      unassigned: 100,
    });
  });

  it("leaves what it collects out of the goals' deposit rate", () => {
    const { inflows } = computeLedgerGoalFunding(
      [movies, roof],
      [makeDeposit("2026-01-05", 200)],
    );
    expect(inflows).toEqual([{ amount: 80, date: "2026-01-05" }]);
  });

  it("collects from what a closing goal gives back (#1376)", () => {
    // $20 comes in for the budget's month; $40 earmarked for the roof comes
    // back when it closes on the 10th, and fills the rest of the month.
    const { collected } = computeLedgerGoalFunding(
      [movies, { ...roof, closedAt: "2026-01-10" }],
      [makeDeposit("2026-01-05", 20), makeEarmark("roof", "2026-01-05", 40)],
    );
    expect(collected).toEqual({ movies: [{ amount: 60, month: "2026-01" }] });
  });

  it("keeps collecting while closed until its overspend is repaid", () => {
    // Closed on the 25th owing $20: February's deposit repays it first.
    const { funded, owed } = computeLedgerGoalFunding(
      [{ ...movies, closedAt: "2026-01-25" }, roof],
      [
        makeDeposit("2026-01-05", 60),
        makeGoalPurchase("movies", "2026-01-20", 80),
        makeDeposit("2026-02-05", 100),
      ],
    );
    expect({ funded, owed }).toEqual({
      funded: { movies: 80, roof: 80 },
      owed: {},
    });
  });

  it("keeps its collections when a lowered cap finds nothing carried over", () => {
    // $60 for January and $40 for February on the 5th; the cap comes down
    // to $50 on the 10th. February carries over $40, so nothing leaves.
    const { collected } = computeLedgerGoalFunding(
      [
        {
          ...movies,
          targetAmount: 50,
          priorSettings: {
            "2026-01-10": { monthlyAmount: 60, priority: 2, targetAmount: 100 },
          },
        },
        roof,
      ],
      [
        makeDeposit("2026-01-05", 100),
        makeGoalPurchase("movies", "2026-01-20", 20),
      ],
      undefined,
      "2026-02",
    );
    expect(collected).toEqual({
      movies: [
        { amount: 60, month: "2026-01" },
        { amount: 40, month: "2026-02" },
      ],
    });
  });

  it("collects up to the monthly amount in force that month", () => {
    // $60 a month until March, when it went up to $100: February's deposit
    // collects at February's rate, for February and for March.
    const { collected } = computeLedgerGoalFunding(
      [
        {
          ...movies,
          monthlyAmount: 100,
          targetAmount: 1000,
          priorSettings: {
            "2026-03-01": {
              monthlyAmount: 60,
              priority: 2,
              targetAmount: 1000,
            },
          },
        },
        roof,
      ],
      [makeDeposit("2026-02-05", 200)],
    );
    expect(collected).toEqual({
      movies: [
        { amount: 60, month: "2026-02" },
        { amount: 60, month: "2026-03" },
      ],
    });
  });

  it("leaves the goals' hold alone when deleted while it owes", () => {
    // $50 unassigned. The roof owes $300 and the budget $50, so January's
    // $100 is held for the roof. Deleting the budget settles its $50 from
    // the free $50; once an earmark repays the roof, all $100 held flows on.
    const { unassigned } = computeLedgerGoalFunding(
      [
        {
          ...movies,
          createdAt: "2026-01-01",
          closedAt: "2026-01-10",
          deletedAt: "2026-01-10",
        },
        { ...roof, createdAt: "2026-01-01" },
        makeGoal({ id: "trip", priority: 3, createdAt: "2026-01-01" }),
      ],
      [
        makeDeposit("2025-12-20", 50),
        makeGoalPurchase("roof", "2026-01-02", 300),
        makeGoalPurchase("movies", "2026-01-02", 50),
        makeDeposit("2026-01-03", 100),
        makeEarmark("roof", "2026-01-15", 300),
      ],
    );
    expect(unassigned).toBe(0);
  });

  it("collects up to its cap if stored without a monthly amount", () => {
    const { funded } = computeLedgerGoalFunding(
      [{ ...movies, monthlyAmount: undefined }, roof],
      [makeDeposit("2026-01-05", 150)],
    );
    expect(funded).toEqual({ movies: 100, roof: 50 });
  });
  it("collects only from money recorded after it was created that day", () => {
    // Created at 10:00 on January 5, the budget takes none of the 09:00 $100,
    // which the roof takes, but all of the 11:00 $30 towards its $60.
    const day = "2026-01-05";
    const at = (time: string) => new Date(`${day}T${time}:00.000Z`);
    const lateMovies = {
      ...movies,
      createdAt: day,
      createdAtTime: at("10:00").toISOString(),
    };
    const { funded } = computeLedgerGoalFunding(
      [lateMovies, roof],
      [
        makeDeposit(day, 100, { createdAt: at("09:00") }),
        makeDeposit(day, 30, { createdAt: at("11:00") }),
      ],
    );
    expect(funded).toEqual({ movies: 30, roof: 100 });
  });
});
