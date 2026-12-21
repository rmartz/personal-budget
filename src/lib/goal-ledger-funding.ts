import {
  budgetCollections,
  type CollectedCents,
  recordCollections,
  trimCollected,
} from "@/lib/budgets/budget-allowance";
import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isGoalNotBudget,
} from "@/lib/firebase/schema/savings-goals";
import { ledgerEventDays } from "@/lib/goal-ledger-events";
import type {
  GoalInflow,
  LedgerGoalFunding,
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
 *    below zero; the rest joins the day's net (step 3). Its room counts the
 *    goal's purchases that day, so it pays what they spend past the target.
 * 3. The day's net, leaving out purchases for `goals` (`goalLinkOf`; a
 *    purchase for any other goal is a plain expense), settles on the
 *    ledger's unassigned money. The whole deposit counts, whether the cash
 *    cap keeps it in cash or sends it to investments. A positive net first
 *    refills unassigned money that is below zero (an overspent ledger, or
 *    spending that ate into goal money). Then it is held as unassigned
 *    money until unassigned money matches what every goal has overspent
 *    (#759 UAT). Of the rest, the open budgets collect first, each up to
 *    what is left of its monthly amount and its cap (`budgetCollections`).
 *    What is left flows to the goals open that day (`isGoalOpenOn`) or
 *    closing that day, each up to its cap, and to the closed goals still
 *    owed for their purchases (`closedSince`), through
 *    `reflowToLedgerGoals`. The closed goals still owed rank first, then
 *    the others as they stood (`ledgerReflowRecipients`). An overspent
 *    goal takes only its normal share, which repays it; the hold shrinks by
 *    as much, and that much of the held money flows on too. A budget's
 *    overspending is repaid by its collection, so none is held for it. A
 *    goal deleted that day while it still owes takes none (step 6 settles
 *    it). Deposits come before the
 *    day's purchases (step 4), so a goal's cap and what it owes here leave
 *    those out. What they can't take stays unassigned. A negative net comes
 *    out of unassigned money, held or not.
 * 4. Each goal purchase spends its goal's unspent funding. What the funding
 *    can't cover is owed, all of it: the goal's funding stays below what it
 *    spent, and unassigned money, which no goal holds, is never drawn on for
 *    it (#759 UAT). A goal the purchase closes keeps the debt (step 5). A
 *    deposit earmarked for it repays it first (step 2); other later
 *    deposits repay it only through its normal share (step 3).
 * 5. Each goal closing that day keeps funding only for what it spent; the
 *    rest comes back to the ledger as a deposit would, refilling unassigned
 *    money below zero before the goals still open take it. A goal still owed
 *    keeps its debt, and is repaid while closed.
 * 6. Each goal deleted that day settles what it still owes from unassigned
 *    money, so a hidden goal never takes deposits.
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
  // The part of unassigned money held back for goals' overspending (step
  // 3). It flows on once the overspending shrinks, with whatever money is
  // flowing then: budgets collect from it on a deposit day, not otherwise.
  let held = 0;
  const collected: CollectedCents = new Map();
  // Budgets collect their allowance apart from the goals' split, and their
  // overspending is repaid by that collection, never held for.
  const goalsOnly = goals.filter(isGoalNotBudget);

  const balances = { funded, spent };
  const spentOf = (goalId: string) => spent.get(goalId) ?? 0;
  const owed = (goalId: string) => owedCents(goalId, balances);
  const totalOwed = () =>
    goalsOnly.reduce((sum, goal) => sum + owed(goal.id), 0);
  const capOn = (goal: BudgetLedgerSavingsGoal, date: CalendarDay) =>
    goalCapCents(goal, date, spent.get(goal.id) ?? 0);
  // Unassigned money can fall below what is held: the held part shrinks too.
  const clampHeld = () => {
    held = Math.min(held, Math.max(0, unassigned));
  };

  // A goal deleted while it still owes takes no more deposits: what it owes
  // comes out of unassigned money, as a deposit later refills.
  const settleDeleted = (goalId: string) => {
    const debt = owed(goalId);
    if (debt === 0) return;
    unassigned -= debt;
    // Money held for a goal's debt settles it, before free money does.
    // Nothing is held for a budget's, so its debt leaves the hold alone.
    if (goalsOnly.some((goal) => goal.id === goalId))
      held = Math.max(0, held - debt);
    clampHeld();
    funded.set(goalId, spent.get(goalId) ?? 0);
  };

  // Money coming to the goals refills unassigned money below zero first.
  // Then it is held until unassigned money matches the overspending (step
  // 3): what flows on, with what was held before, is the most that one
  // normal split can share while unassigned money still covers what is
  // overspent after it. Shares that repay overspent goals shrink what must
  // be held, so they let that much more flow. When the money came from
  // deposits (`fromDeposits`), budgets collect their allowance from what
  // flows before the goals share it; money a goal gives back never counts
  // towards a budget's month. Returns what of
  // `cents` was offered to the goals, taken or not.
  const fundGoals = (
    date: CalendarDay,
    cents: number,
    closingToday: readonly string[] = [],
    fromDeposits = false,
  ) => {
    const refill = Math.min(cents, Math.max(0, -unassigned));
    unassigned += refill;
    const available = cents - refill + held;
    if (available <= 0) return 0;
    const free = unassigned - held;
    const owedNow = totalOwed();
    const recipients = ledgerReflowRecipients(
      goalsOnly,
      date,
      closingToday,
      balances,
    );
    // Budgets collect first, then the goals share the rest.
    const outcome = (flowing: number) => {
      const takes = fromDeposits
        ? budgetCollections(goals, date, flowing, balances, collected)
        : {};
      let given = Object.values(takes).reduce((sum, take) => sum + take, 0);
      const shares = reflowToLedgerGoals(recipients, flowing - given);
      let repaid = 0;
      for (const [id, share] of Object.entries(shares)) {
        given += share;
        repaid += Math.min(share, owed(id));
      }
      const slack = free + available - given - (owedNow - repaid);
      return { given, shares, slack, takes };
    };
    // The largest whole number of cents that keeps the overspending covered:
    // all of it when nothing would stay overspent, as on most days.
    let low = outcome(available).slack >= 0 ? available : 0;
    let high = available;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (outcome(mid).slack >= 0) low = mid;
      else high = mid - 1;
    }
    const { given, shares, takes } = outcome(low);
    for (const [id, share] of Object.entries({ ...shares, ...takes }))
      funded.set(id, (funded.get(id) ?? 0) + share);
    recordCollections(collected, date, takes);
    unassigned = free + available - given;
    held = available - low;
    // What budgets collected never reaches the goals, so it stays out of the
    // goal-ETA deposit rate. Held money from earlier deposits that reaches
    // them now counts as offered today.
    const taken = Object.values(takes).reduce((sum, take) => sum + take, 0);
    const offered = Math.max(0, Math.min(low, cents - refill) - taken);
    const fromHeld = low - taken - offered;
    if (fromHeld > 0) inflows.push({ date, amount: fromHeld / 100 });
    return offered;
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

  for (const day of ledgerEventDays(goals, transactions)) {
    for (const goal of goals) {
      const keep = capOn(goal, day.date);
      const excess = (funded.get(goal.id) ?? 0) - keep;
      if (excess > 0) {
        funded.set(goal.id, keep);
        trimCollected(
          collected,
          goal.id,
          day.date,
          excess,
          keep - spentOf(goal.id),
        );
        fundGoals(day.date, excess);
      }
    }

    for (const { goalId, cents } of day.transfersIn) {
      const rest = fundUpTo(goalId, cents, (goal) =>
        Math.max(0, capOn(goal, day.date) - (funded.get(goalId) ?? 0)),
      );
      if (rest > 0) fundGoals(day.date, rest);
    }

    // An earmark has room for its goal's purchases that same day too, so a
    // gift for a goal pays what the goal spends past its target that day,
    // which unassigned money no longer covers (step 4).
    const spentToday = new Map(spent);
    for (const { goalId, cents } of day.purchases)
      spentToday.set(goalId, (spentToday.get(goalId) ?? 0) + cents);
    let earmarkedRest = 0;
    for (const { goalId, cents } of day.earmarks) {
      earmarkedRest += fundUpTo(goalId, cents, (goal) =>
        goalRoomCents(goal, day.date, day.closingGoalIds, {
          funded,
          spent: spentToday,
        }),
      );
    }

    // An earmark repaying an overspent goal lets go of held money too.
    const netCents = day.netCents + earmarkedRest;
    if (netCents > 0) {
      // A goal closing today still takes today's deposits: they come before
      // its purchase, and its closing gives back what it doesn't spend.
      const toGoals = fundGoals(day.date, netCents, day.closingGoalIds, true);
      // Only what the day's other deposits would have offered on their own:
      // they refill unassigned money before the rest of an earmark does, and
      // a negative earmark takes away from them.
      const refill = netCents - toGoals;
      const offered = Math.max(0, Math.min(day.netCents, netCents) - refill);
      if (offered > 0) inflows.push({ date: day.date, amount: offered / 100 });
    } else {
      unassigned += netCents;
      clampHeld();
      // An earmark that repaid an overspent goal can let held money go.
      if (held > 0) fundGoals(day.date, 0, day.closingGoalIds, true);
    }

    for (const { goalId, cents } of day.purchases) {
      spent.set(goalId, (spent.get(goalId) ?? 0) + cents);
      // What the goal's funding can't cover is owed, never taken from money
      // no goal holds; later deposits repay it (step 4).
      // A purchase dated after its goal was deleted owes nothing either.
      const deletedAt = goals.find((goal) => goal.id === goalId)?.deletedAt;
      if (deletedAt !== undefined && day.date > deletedAt)
        settleDeleted(goalId);
    }

    for (const goalId of day.closingGoalIds) {
      // A goal still owed for its purchases keeps its funding, and its debt.
      const release = (funded.get(goalId) ?? 0) - (spent.get(goalId) ?? 0);
      if (release > 0) {
        funded.set(goalId, spent.get(goalId) ?? 0);
        trimCollected(collected, goalId, day.date, release, 0);
        fundGoals(day.date, release);
      }
    }

    for (const goalId of day.deletedGoalIds) settleDeleted(goalId);
  }

  return {
    funded: Object.fromEntries(
      [...funded].map(([id, cents]) => [id, cents / 100]),
    ),
    owed: Object.fromEntries(
      goals
        .map((goal) => [goal.id, owed(goal.id) / 100] as const)
        .filter(([, amount]) => amount > 0),
    ),
    unassigned: unassigned / 100,
    inflows,
    collected: Object.fromEntries(
      [...collected].map(([id, { cents, month }]) => [
        id,
        { amount: cents / 100, month },
      ]),
    ),
  };
}
