import { bookBill, settleBillChange } from "@/lib/budgets/bill-lowering";
import { paidDueDays } from "@/lib/budgets/bill-payments";
import {
  budgetHeadroomCents,
  budgetPeriods,
  capsCarryOverOnly,
  changeBudgets,
  newCollectedCents,
  startBudgetDay,
  trimCollected,
} from "@/lib/budgets/budget-allowance";
import { centsFor } from "@/lib/budgets/budget-months";
import { keepPastCap } from "@/lib/budgets/budget-period-cap";
import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";
import { fundEarmarks } from "@/lib/goal-ledger-earmarks";
import {
  type LedgerEventDay,
  ledgerEventDays,
  withSpendingNetted,
} from "@/lib/goal-ledger-events";
import {
  type LedgerGoalFunding,
  ledgerGoalFundingFrom,
} from "@/lib/goal-ledger-funding-result";
import { goalInflowTracker } from "@/lib/goal-ledger-inflows";
import { monthStartTracker } from "@/lib/goal-ledger-month-start";
import { fixedOpenings, ledgerOpenings } from "@/lib/goal-ledger-opening";
import { unassignedPool } from "@/lib/goal-ledger-pool";
import { fundUpTo, goalCapCents } from "@/lib/goal-ledger-recipients";
import {
  changedBills,
  dayReleases,
  heldPastCaps,
  loweredGoals,
  takeSpendingBeforeChange,
} from "@/lib/goal-ledger-releases";
import { goalBeforeChange } from "@/lib/goal-settings";

/**
 * Derives the funding of one ledger's goals by replaying the ledger a
 * calendar day at a time, as its balance is (`groupLedgerDays`). It settles
 * each day's net on unassigned money rather than through `settleLedgerDay`:
 * the whole deposit funds goals, so how the cash cap splits it between cash
 * and investments doesn't change funding. Nothing is stored, so editing or
 * deleting any past transaction, or closing a goal, re-derives every goal's
 * funding.
 *
 * Each day, in order:
 * 1. A record whose change may give money back (`mayGiveBackOn`) first settles
 *    as it stood before: money past its cap leaves, then it spends what it
 *    spent that day (`takeSpendingBeforeChange`), which steps 3 and 4 leave
 *    out. Then a goal whose cap came down that day below its funding keeps only
 *    its new cap, and a bill only what its new amount needs
 *    (`settleBillChange`, #1376). A bill whose payment was skipped or lowered that
 *    day gives back at most what that payment no longer costs (#1404).
 *    The rest, like money past a carryover cap as a month or period begins,
 *    comes back to the ledger as a deposit would (step 3), except that the
 *    record it came from takes none. A budget's lower amount gives
 *    nothing back: it applies from its next period (`changeBudgets`, #1376).
 *    A goal's cap is its target, or what it has spent if that is more: a
 *    goal bought ahead of its funding is owed the difference, and the stored
 *    target never changes, so deleting a purchase brings the cap back down.
 *    A budget's cap is its target plus what it has spent, so what it holds
 *    unspent never passes its target. A lower carryover cap takes nothing that
 *    day: it applies from the budget's next period (`updateCap`).
 * 2. Each goal transfer in (`goalLinkOf`), a moved goal's funding arriving
 *    with it, funds that goal up to its cap; the rest comes in as a deposit
 *    would (step 3).
 *    Then each deposit earmarked for a goal (`goalLinkOf`) funds that
 *    goal up to its room (`goalRoomCents`), even while unassigned money is
 *    below zero; the rest joins the day's net (step 3). Its room counts the
 *    goal's purchases that day, so it pays what they spend past the target.
 * 3. The day's net, leaving out purchases for `goals` (`goalLinkOf`; a
 *    purchase for any other goal is a plain expense), settles on the
 *    ledger's unassigned money. The whole deposit counts, whether the cash
 *    cap keeps it in cash or sends it to investments. A positive net first
 *    refills unassigned money that is below zero (an overspent ledger, or
 *    spending that ate into goal money). Then it is held as unassigned
 *    money until unassigned money matches what every goal has overspent
 *    (#759 UAT). Of the rest, the open budgets collect first, each up to its
 *    month's shortfall, next month's amount and its cap (`budgetCollections`).
 *    What is left flows to the goals open that day (`isGoalOpenOn`) or
 *    closing that day, each up to its cap, and to the closed goals still
 *    owed for their purchases (`closedSince`), through
 *    `reflowToLedgerGoals`. The closed goals still owed rank first, then
 *    the others as they stood (`ledgerReflowRecipients`). An overspent
 *    goal takes only its normal share, which repays it; the hold shrinks by
 *    as much, and that much of the held money flows on too. A budget's
 *    overspending is repaid by its collection, so none is held for it. A
 *    goal deleted that day while it still owes takes none (step 6 settles
 *    it). Deposits come before the day's other purchases (step 4), so a goal's cap
 *    and what it owes here leave those out. What they can't take stays
 *    unassigned. A negative net comes out of unassigned money, held or not.
 * 4. Each other goal purchase spends its goal's unspent funding. What the funding
 *    can't cover is owed, all of it: the goal's funding stays below what it
 *    spent, and unassigned money, which no goal holds, is never drawn on for
 *    it (#759 UAT). A goal the purchase closes keeps the debt (step 5). A
 *    deposit earmarked for it repays it first (step 2); other later
 *    deposits repay it only through its normal share (step 3).
 * 5. Each goal closing that day keeps funding only for what it spent; the
 *    rest, its unspent opening included, comes back to the ledger as a deposit
 *    would (step 3), and the closed goal takes none (#1376). A goal still
 *    owed keeps its debt, and is repaid while closed.
 * 6. Each goal deleted that day settles what it still owes from unassigned
 *    money, so a hidden goal never takes deposits.
 *
 * A record created with an opening amount takes it as the day reaches the
 * moment it was created (`fixedOpenings`): a budget at most what the ledger
 * had free then, a goal all of it up to its target, even past the free
 * money (#849). Money recorded later never changes it (step 3, #1068).
 *
 * A goal moving away open that day (`leavingGoalIds`) takes part in the whole
 * day as it did before the move, since its funding was fixed at the end of
 * the day: it shares the money handed out in every step, ranked where it
 * stood, and its transfer out and closing come after the day's other
 * closings (step 5), so the goals it leaves keep the funding they had.
 *
 * Each day uses the priorities and targets in force that day
 * (`goalSettingsOn`): a change applies from its day on, the whole of that
 * day included, and never rewrites funding before it. Money is
 * unassigned only when no record can take it, and it is deliberately never
 * handed out later: a new goal, or one whose target went up, fills
 * only from later deposits and closings, or from a deposit earmarked for it,
 * whatever day that is dated. The one exception is money held for
 * overspending (step 3): once let go, it flows to the records sharing then,
 * even ones created after the deposit it came from, on a later day or later
 * the same day (#999).
 *
 * @param fixed - What each opening takes, in cents by id (`fixedOpenings`).
 * @param throughMonth - The month to replay through (`ledgerEventDays`).
 * @param throughDay - The day to replay through, for what each budget with a
 *   cadence has left in that day's period; the last event day without it.
 */
export function computeLedgerGoalFunding(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  fixed = fixedOpenings(goals, transactions, computeLedgerGoalFunding),
  throughMonth?: string,
  throughDay?: CalendarDay,
): LedgerGoalFunding {
  const funded = new Map(goals.map((goal) => [goal.id, 0]));
  const spent = new Map(goals.map((goal) => [goal.id, 0]));
  // The goal-ETA deposit rate's inflows, and each goal's funding history.
  const rate = goalInflowTracker(funded);
  const collected = newCollectedCents(goals, fixed, paidDueDays(transactions));
  const balances = { funded, spent };
  const openings = ledgerOpenings(goals, balances, fixed);
  // A budget's cap limits only what it carries over (#1156).
  const capOn = (goal: BudgetLedgerSavingsGoal, date: CalendarDay) =>
    goalCapCents(goal, date, spent.get(goal.id) ?? 0) +
    budgetHeadroomCents(collected, goal, date, spent.get(goal.id) ?? 0);
  const pool = unassignedPool({ balances, collected, goals, rate });
  const { fundGoals, settleDeleted } = pool;

  const spend = (date: CalendarDay, goalId: string, cents: number) => {
    spent.set(goalId, (spent.get(goalId) ?? 0) + cents);
    collected.bills.spentOn.set(goalId, date);
    // A record deleted that day, as one a goal leaves moving away is, settles
    // what it owes at the day's end (step 6), one deleted earlier at once.
    const deletedAt = goals.find((goal) => goal.id === goalId)?.deletedAt;
    if (deletedAt !== undefined && date > deletedAt) settleDeleted(goalId);
  };

  // A goal still owed for its purchases keeps its funding, and its debt.
  const close = (
    day: LedgerEventDay,
    goalId: string,
    closingToday: readonly string[],
  ) => {
    const release = (funded.get(goalId) ?? 0) - (spent.get(goalId) ?? 0);
    if (release <= 0) return;
    funded.set(goalId, spent.get(goalId) ?? 0);
    trimCollected(collected, goalId, day.date, release, balances);
    // A closing has no time either, so records created that day take none.
    fundGoals(day, release, {
      closingToday,
      givenBackBy: goalId,
      notYetCreated: day.timedCreations,
    });
  };

  const monthStart = monthStartTracker(
    goals,
    balances,
    collected.bills,
    (goalId, month) => centsFor(collected.forMonth, goalId, month),
    throughMonth,
  );
  const days = ledgerEventDays(goals, transactions, throughMonth, throughDay);
  for (const day of days) {
    rate.startDay();
    // What a lower target, or money past a cap, gives back (#1376).
    const { release, released } = dayReleases(funded);
    const releasePastCaps = (records: BudgetLedgerSavingsGoal[]) => {
      for (const record of records)
        keepPastCap(record.id, day.date, {
          balances,
          periods: collected.periods,
        });
      for (const { excess, goal } of heldPastCaps(records, funded, (goal) =>
        capOn(goal, day.date),
      )) {
        // Past a carryover cap, only carried-over money leaves (#1156).
        if (!capsCarryOverOnly(goal, day.date))
          trimCollected(collected, goal.id, day.date, excess, balances);
        release(goal.id, excess);
        if (isBill(goal)) bookBill(collected, goal.id, day.date, balances);
      }
    };
    startBudgetDay(collected, goals, day.date, balances);
    monthStart.startMonth(day.date);
    // Money past a cap as a period begins leaves by the amount from before a
    // change today, so putting the amount back changes nothing.
    releasePastCaps(
      goals.filter(
        ({ id, priorSettings }) =>
          priorSettings?.[day.date] !== undefined && collected.periods.has(id),
      ),
    );
    // A record lowered today starts the day, and spends, as it stood before.
    const lowered = loweredGoals(goals, day.date);
    for (const goal of lowered) {
      const before = goalBeforeChange(goal, day.date);
      releasePastCaps([before]);
      for (const { cents } of takeSpendingBeforeChange(day, goal.id))
        spend(day.date, goal.id, cents);
    }
    changeBudgets(collected, goals, day.date, balances);
    for (const { goal, mostCents } of changedBills(goals, day.date))
      settleBillChange(collected, goal, day.date, balances, release, mostCents);
    monthStart.applyCaps(day.date);
    releasePastCaps(goals);
    // The goals created later than part `part` of the day take no share of it.
    const notYetCreated = (part: number) => day.timedCreations.slice(part);

    // It comes back as the day starts: a change of settings has no time, so
    // goals created later that day take none of it.
    for (const { cents, givenBackBy } of released(goals, day.date))
      fundGoals(day, cents, {
        closingToday: day.leavingGoalIds,
        givenBackBy,
        notYetCreated: notYetCreated(0),
      });

    for (const { goalId, cents, part } of day.transfersIn) {
      const rest = fundUpTo(funded, goals, goalId, cents, (goal) =>
        Math.max(0, capOn(goal, day.date) - (funded.get(goalId) ?? 0)),
      );
      if (rest > 0)
        fundGoals(day, rest, {
          closingToday: day.leavingGoalIds,
          notYetCreated: notYetCreated(part),
        });
    }

    const earmarkedRest = fundEarmarks(day, goals, balances, collected);

    // Each part of the day settles in turn, shared only among the goals
    // created by then (#1039). The day's spending nets against it first.
    const parts = withSpendingNetted(
      day.netParts.map((cents, part) => cents + (earmarkedRest[part] ?? 0)),
    );
    let toGoalsToday = 0;
    parts.forEach((netCents, part) => {
      pool.add(-openings.open(day, part, pool.unassigned(), pool.held()));
      monthStart.addOpenings(day.date, openings.opened);
      if (netCents > 0) {
        // A goal closing today still takes today's deposits (step 5).
        toGoalsToday += fundGoals(day, netCents, {
          closingToday: day.closingGoalIds,
          fromDeposits: true,
          notYetCreated: notYetCreated(part),
        });
      } else {
        pool.add(netCents);
        // An earmark that repaid an overspent goal can let held money go.
        if (pool.canLetGo())
          fundGoals(day, 0, {
            closingToday: day.closingGoalIds,
            fromDeposits: true,
            notYetCreated: notYetCreated(part),
          });
      }
    });
    rate.countDeposits(day, {
      dayCents: Math.max(
        0,
        parts.reduce((sum, cents) => sum + cents, 0),
      ),
      toGoalsCents: toGoalsToday,
    });

    for (const { goalId, cents } of day.purchases)
      spend(day.date, goalId, cents);

    const isLeaving = (goalId: string) => day.leavingGoalIds.includes(goalId);
    for (const goalId of day.closingGoalIds.filter((id) => !isLeaving(id)))
      close(day, goalId, day.leavingGoalIds);
    for (const { goalId, cents } of day.transfersOut)
      spend(day.date, goalId, cents);
    for (const goalId of day.leavingGoalIds) close(day, goalId, []);

    for (const goalId of day.deletedGoalIds) settleDeleted(goalId);
    rate.endDay(day.date, pool.held());
  }

  return ledgerGoalFundingFrom(balances, pool.unassigned(), rate, {
    collected,
    heldAtMonthStart: monthStart.finish(),
    opened: openings.opened,
    periods: budgetPeriods(collected, goals, balances, days, throughDay),
  });
}
