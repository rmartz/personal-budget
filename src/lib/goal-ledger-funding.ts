import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  type LedgerEventDay,
  ledgerEventDays,
  withSpendingNetted,
} from "@/lib/goal-ledger-events";
import {
  type GoalInflow,
  type LedgerGoalFunding,
  ledgerGoalFundingFrom,
} from "@/lib/goal-ledger-funding-result";
import {
  goalCapCents,
  goalRoomCents,
  ledgerReflowRecipients,
  owedCents,
} from "@/lib/goal-ledger-recipients";
import { reflowToLedgerGoals } from "@/lib/goal-reflow";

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
 * 1. A goal whose cap came down that day below its funding keeps only its
 *    new cap; the rest comes back to the ledger as a deposit would (step 3).
 *    A goal's cap is its target, or what it has spent if that is more: a
 *    goal bought ahead of its funding is owed the difference, and the stored
 *    target never changes, so deleting a purchase brings the cap back down.
 *    A budget's cap is its target plus what it has spent, so it refills.
 * 2. Each goal transfer in (`goalLinkOf`), a moved goal's funding arriving
 *    with it, funds that goal up to its cap; the rest comes in as a deposit
 *    would (step 3).
 *    Then each deposit earmarked for a goal (`goalLinkOf`) funds that
 *    goal up to its room (`goalRoomCents`), even while unassigned money is
 *    below zero; the rest joins the day's net (step 3).
 * 3. The day's net, leaving out purchases for `goals` (`goalLinkOf`; a
 *    purchase for any other goal is a plain expense), settles on the
 *    ledger's unassigned money. The whole deposit counts, whether the cash
 *    cap keeps it in cash or sends it to investments. A positive net first
 *    refills unassigned money that is below zero (an overspent ledger, or
 *    spending that ate into goal money); the rest flows to the goals open
 *    that day (`isGoalOpenOn`) or closing that day, each up to its cap, and
 *    to the closed goals still owed for their purchases (`closedSince`),
 *    ranked where they stood when they closed, through
 *    `reflowToLedgerGoals`. A goal deleted that day while it still owes
 *    takes none (step 6 settles it). Deposits come before the day's
 *    purchases (step 4), so a goal's cap and what it owes here leave those
 *    out. What they can't take stays unassigned. A negative net comes out
 *    of unassigned money.
 * 4. Each goal purchase spends its goal's unspent funding. Unassigned money
 *    above zero, which no goal holds, covers what the funding can't, and the
 *    goal's funding rises by that much. The rest is owed: the goal's funding
 *    stays below what it spent. A deposit earmarked for it repays it first
 *    (step 2); other later deposits repay it at the goal's own priority
 *    (step 3), never ahead of the goals above it.
 * 5. Each goal closing that day keeps funding only for what it spent; the
 *    rest comes back to the ledger as a deposit would, refilling unassigned
 *    money below zero before the goals still open take it. A goal still owed
 *    keeps its debt, and is repaid while closed.
 * 6. Each goal deleted that day settles what it still owes from unassigned
 *    money, so a hidden goal never takes deposits.
 *
 * A goal moving away open that day (`leavingGoalIds`) takes part in the whole
 * day as it did before the move, since its funding was fixed at the end of
 * the day: it shares the money handed out in every step, ranked where it
 * stood, and its transfer out and closing come after the day's other
 * closings (step 5), so the goals it leaves keep the funding they had.
 *
 * Each day uses the priorities and targets in force that day
 * (`goalSettingsOn`): a change applies from its day on, the whole of that
 * day included, and never rewrites funding before it. Unassigned money is
 * never handed out later: a new goal, or one whose target went up, fills
 * only from later deposits and closings, or from a deposit earmarked for it,
 * whatever day that is dated.
 *
 * @param goals - The ledger's goals, open and closed.
 * @param transactions - The ledger's transactions, all of them.
 */
export function computeLedgerGoalFunding(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
): LedgerGoalFunding {
  const funded = new Map(goals.map((goal) => [goal.id, 0]));
  const spent = new Map(goals.map((goal) => [goal.id, 0]));
  const inflows: GoalInflow[] = [];
  let unassigned = 0;

  const balances = { funded, spent };
  const owed = (goalId: string) => owedCents(goalId, balances);
  const capOn = (goal: BudgetLedgerSavingsGoal, date: CalendarDay) =>
    goalCapCents(goal, date, spent.get(goal.id) ?? 0);

  // A goal deleted while it still owes takes no more deposits: what it owes
  // comes out of unassigned money, as a deposit later refills.
  const settleDeleted = (goalId: string) => {
    const debt = owed(goalId);
    if (debt === 0) return;
    unassigned -= debt;
    funded.set(goalId, spent.get(goalId) ?? 0);
  };

  const reflow = (
    day: LedgerEventDay,
    cents: number,
    closingToday: readonly string[],
    notYetCreated: readonly string[],
  ) => {
    const recipients = ledgerReflowRecipients(
      notYetCreated.length === 0
        ? goals
        : goals.filter((goal) => !notYetCreated.includes(goal.id)),
      day.date,
      closingToday,
      balances,
      day.leavingGoalIds,
    );
    let given = 0;
    for (const [id, share] of Object.entries(
      reflowToLedgerGoals(recipients, cents),
    )) {
      funded.set(id, (funded.get(id) ?? 0) + share);
      given += share;
    }
    unassigned += cents - given;
  };

  // Money coming to the goals refills unassigned money below zero first, as
  // a deposit does; the rest flows to them, leaving out the goals created
  // later that day (#1039). Returns what flowed on.
  // A goal leaving that day always takes its share (`leavingGoalIds`).
  const fundGoals = (
    day: LedgerEventDay,
    cents: number,
    closingToday: readonly string[] = day.leavingGoalIds,
    notYetCreated: readonly string[] = [],
  ) => {
    const refill = Math.min(cents, Math.max(0, -unassigned));
    unassigned += refill;
    const toGoals = cents - refill;
    if (toGoals > 0) reflow(day, toGoals, closingToday, notYetCreated);
    return toGoals;
  };

  // Funds one goal up to its room, and returns what it couldn't take.
  const fundUpTo = (
    goalId: string,
    cents: number,
    roomOf: (goal: BudgetLedgerSavingsGoal) => number,
  ) => {
    const goal = goals.find((g) => g.id === goalId);
    if (goal === undefined) return cents;
    const kept = Math.max(0, Math.min(cents, roomOf(goal)));
    funded.set(goal.id, (funded.get(goal.id) ?? 0) + kept);
    return cents - kept;
  };

  const spend = (date: CalendarDay, goalId: string, cents: number) => {
    spent.set(goalId, (spent.get(goalId) ?? 0) + cents);
    // Money no goal holds covers what the funding can't; the rest is owed,
    // and later deposits repay it (step 4).
    const covered = Math.min(owed(goalId), Math.max(0, unassigned));
    if (covered > 0) {
      unassigned -= covered;
      funded.set(goalId, (funded.get(goalId) ?? 0) + covered);
    }
    // A purchase dated after its goal was deleted owes nothing either.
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
    if (release > 0) {
      funded.set(goalId, spent.get(goalId) ?? 0);
      fundGoals(day, release, closingToday);
    }
  };

  for (const day of ledgerEventDays(goals, transactions)) {
    // The goals created later than part `part` of the day take no share of it.
    const notYetCreated = (part: number) => day.timedCreations.slice(part);

    for (const goal of goals) {
      const keep = capOn(goal, day.date);
      const excess = (funded.get(goal.id) ?? 0) - keep;
      if (excess > 0) {
        funded.set(goal.id, keep);
        // A lowered target applies from the start of the day: its change
        // has no time, so goals created later that day take none of it.
        fundGoals(day, excess, day.leavingGoalIds, notYetCreated(0));
      }
    }

    for (const { goalId, cents, part } of day.transfersIn) {
      const rest = fundUpTo(goalId, cents, (goal) =>
        Math.max(0, capOn(goal, day.date) - (funded.get(goalId) ?? 0)),
      );
      if (rest > 0)
        fundGoals(day, rest, day.leavingGoalIds, notYetCreated(part));
    }

    const earmarkedRest = day.netParts.map(() => 0);
    for (const { goalId, cents, part } of day.earmarks) {
      earmarkedRest[part] =
        (earmarkedRest[part] ?? 0) +
        fundUpTo(goalId, cents, (goal) =>
          goalRoomCents(goal, day.date, day.closingGoalIds, balances),
        );
    }

    // Each part of the day settles in turn, shared only among the goals
    // created by then (#1039); a day with no timed creation is one part.
    // The day's spending nets against its deposits first.
    const parts = withSpendingNetted(
      day.netParts.map((cents, part) => cents + (earmarkedRest[part] ?? 0)),
    );
    let toGoalsToday = 0;
    parts.forEach((netCents, part) => {
      if (netCents > 0) {
        // A goal closing today still takes today's deposits: they come
        // before its purchase, and its closing gives back what it doesn't
        // spend.
        toGoalsToday += fundGoals(
          day,
          netCents,
          day.closingGoalIds,
          notYetCreated(part),
        );
      } else {
        unassigned += netCents;
      }
    });
    // Only what the other deposits would have offered on their own, over
    // the whole day, so splitting it never changes the rate: they refill
    // unassigned money before the rest of an earmark does, and a negative
    // earmark takes away from them.
    const dayCents = Math.max(
      0,
      parts.reduce((sum, cents) => sum + cents, 0),
    );
    const refill = dayCents - toGoalsToday;
    const offered = Math.max(0, Math.min(day.netCents, dayCents) - refill);
    if (offered > 0) inflows.push({ date: day.date, amount: offered / 100 });

    for (const { goalId, cents } of day.purchases)
      spend(day.date, goalId, cents);

    const isLeaving = (goalId: string) => day.leavingGoalIds.includes(goalId);
    for (const goalId of day.closingGoalIds.filter((id) => !isLeaving(id)))
      close(day, goalId, day.leavingGoalIds);
    for (const { goalId, cents } of day.transfersOut)
      spend(day.date, goalId, cents);
    for (const goalId of day.leavingGoalIds) close(day, goalId, []);

    for (const goalId of day.deletedGoalIds) settleDeleted(goalId);
  }

  return ledgerGoalFundingFrom(balances, unassigned, inflows);
}
