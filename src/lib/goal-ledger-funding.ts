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
import {
  createdGoals,
  type LedgerEventDay,
  ledgerEventDays,
  withSpendingNetted,
} from "@/lib/goal-ledger-events";
import {
  type LedgerGoalFunding,
  ledgerGoalFundingFrom,
} from "@/lib/goal-ledger-funding-result";
import { goalInflowTracker } from "@/lib/goal-ledger-inflows";
import { fixedOpenings, ledgerOpenings } from "@/lib/goal-ledger-opening";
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
 *    A budget's cap is its target plus what it has spent, so what it holds
 *    unspent never passes its target.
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
 *    it). Deposits come before the day's purchases (step 4), so a goal's cap
 *    and what it owes here leave those out. What they can't take stays
 *    unassigned. A negative net comes out of unassigned money, held or not.
 *    A one-off deposit (`isOneOffDeposit`, #849) is part of the net and
 *    funds goals the same way, but the day's inflow, which the deposit rate
 *    is built from, counts only what the ordinary deposits offered on their
 *    own, as with the rest of an earmark: they refill unassigned money below
 *    zero first, and one-off money held for overspending never counts when
 *    it flows. The date matters: a one-off deposit dated before an ordinary
 *    one refills overspending first, as any earlier deposit does, while one
 *    on the same day refills after the ordinary deposits.
 * 4. Each goal purchase spends its goal's unspent funding. What the funding
 *    can't cover is owed, all of it: the goal's funding stays below what it
 *    spent, and unassigned money, which no goal holds, is never drawn on for
 *    it (#759 UAT). A goal the purchase closes keeps the debt (step 5). A
 *    deposit earmarked for it repays it first (step 2); other later
 *    deposits repay it only through its normal share (step 3).
 * 5. Each goal closing that day keeps funding only for what it spent; the
 *    rest comes back to the ledger as a deposit would, refilling unassigned
 *    money below zero before the goals still open take it. What a budget
 *    hasn't spent of its opening goes back to unassigned money instead
 *    (`ledgerOpenings`). A goal still owed keeps its debt, and is repaid
 *    while closed.
 * 6. Each goal deleted that day settles what it still owes from unassigned
 *    money, so a hidden goal never takes deposits.
 *
 * A record created with an opening amount takes, as the day reaches the
 * moment it was created, what the ledger had free then (`fixedOpenings`):
 * money recorded later never changes it (step 3, #1068). Closing, it gives
 * back what it hasn't spent of it (step 5).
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
 * whatever day that is dated. The one exception is money held for
 * overspending (step 3): once let go, it flows to the goals sharing then,
 * even ones created after the deposit it came from, on a later day or later
 * the same day (#999).
 *
 * @param goals - The ledger's goals, open and closed.
 * @param transactions - The ledger's transactions, all of them.
 * @param fixed - What each opening takes, in cents by id (`fixedOpenings`).
 */
export function computeLedgerGoalFunding(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  fixed = fixedOpenings(goals, transactions, computeLedgerGoalFunding),
): LedgerGoalFunding {
  const funded = new Map(goals.map((goal) => [goal.id, 0]));
  const spent = new Map(goals.map((goal) => [goal.id, 0]));
  // The goal-ETA deposit rate's inflows.
  const rate = goalInflowTracker();
  let unassigned = 0;
  // The part of unassigned money held back for goals' overspending (step
  // 3). It flows on as a deposit would once the overspending shrinks:
  // budgets collect from it when a deposit or an earmark lets it go, not
  // when a closing, a lowered cap or a transfer in does.
  let held = 0;
  // What was owed when money was last held: a zero release only runs once
  // that shrinks, so it never lets one more cent go on its own.
  let owedWhenHeld = 0;
  const collected: CollectedCents = new Map();
  // Budgets collect their allowance apart from the goals' split, and their
  // overspending is repaid by that collection, never held for.
  const goalsOnly = goals.filter(isGoalNotBudget);

  const balances = { funded, spent };
  const openings = ledgerOpenings(goals, balances, fixed);
  const spentOf = (goalId: string) => spent.get(goalId) ?? 0;
  const owed = (goalId: string) => owedCents(goalId, balances);
  const totalOwed = () =>
    goalsOnly.reduce((sum, goal) => sum + owed(goal.id), 0);
  const capOn = (goal: BudgetLedgerSavingsGoal, date: CalendarDay) =>
    goalCapCents(goal, date, spent.get(goal.id) ?? 0);
  // Unassigned money can fall below what is held: the held part shrinks too.
  const clampHeld = () => {
    held = Math.min(held, Math.max(0, unassigned));
    rate.clamp(held);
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
    // Nothing was repaid, so a zero release still has nothing to let go.
    owedWhenHeld = Math.min(owedWhenHeld, totalOwed());
  };

  // Money coming to the goals refills unassigned money below zero first.
  // Then it is held until unassigned money matches the overspending (step
  // 3): what flows on, with what was held before, is the most that one
  // normal split can share while unassigned money still covers what is
  // overspent after it. Shares that repay overspent goals shrink what must
  // be held, so they let that much more flow. When the money came from
  // deposits (`fromDeposits`), budgets collect their allowance from what
  // flows before the goals share it; money a goal gives back never counts
  // towards a budget's month. Returns what of `cents` was offered to the
  // goals, taken or not, after the budgets' collections. The goals and
  // budgets created later that day take no share (#1039). Held money flows
  // to the goals sharing when it is let go, even ones created after the
  // deposit it came from. A goal leaving that day always takes its share
  // (`leavingGoalIds`). `fromDeposits` also says `cents` is the day's
  // deposits, which the goal-ETA rate counts once they flow.
  const fundGoals = (
    day: LedgerEventDay,
    cents: number,
    closingToday: readonly string[] = day.leavingGoalIds,
    notYetCreated: readonly string[] = [],
    fromDeposits = false,
  ) => {
    const refill = Math.min(cents, Math.max(0, -unassigned));
    unassigned += refill;
    const available = cents - refill + held;
    if (available <= 0) return 0;
    const free = unassigned - held;
    const owedNow = totalOwed();
    const recipients = ledgerReflowRecipients(
      createdGoals(goalsOnly, notYetCreated),
      day.date,
      closingToday,
      balances,
      day.leavingGoalIds,
    );
    // Budgets collect first, then the goals share the rest.
    const outcome = (flowing: number) => {
      const takes = fromDeposits
        ? budgetCollections(
            createdGoals(goals, notYetCreated),
            day.date,
            flowing,
            balances,
            collected,
          )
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
    recordCollections(collected, day.date, takes);
    unassigned = free + available - given;
    held = available - low;
    owedWhenHeld = totalOwed();
    // What budgets collected never reaches the goals, so it stays out of the
    // goal-ETA deposit rate; they collect from the day's deposits first.
    const taken = Object.values(takes).reduce((sum, take) => sum + take, 0);
    rate.collected(taken);
    const fromCents = Math.min(low, cents - refill);
    rate.flowed(day.date, {
      released: low - Math.max(fromCents, taken),
      newlyHeld: fromDeposits ? Math.max(0, cents - refill - low) : 0,
      held,
    });
    return Math.max(0, fromCents - taken);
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
    // What the goal's funding can't cover is owed, never taken from money
    // no goal holds; later deposits repay it (step 4). A record deleted that
    // day, as one a goal leaves moving away is, settles it from unassigned
    // money instead (step 6). A purchase dated after its goal was deleted
    // owes nothing either.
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
    const back = openings.giveBack(goalId, Math.max(0, release));
    if (release <= 0) return;
    funded.set(goalId, spent.get(goalId) ?? 0);
    trimCollected(collected, goalId, day.date, release, 0);
    unassigned += back;
    fundGoals(day, release - back, closingToday);
  };

  for (const day of ledgerEventDays(goals, transactions)) {
    rate.startDay();
    // The goals created later than part `part` of the day take no share of it.
    const notYetCreated = (part: number) => day.timedCreations.slice(part);

    for (const goal of goals) {
      const keep = capOn(goal, day.date);
      const excess = (funded.get(goal.id) ?? 0) - keep;
      if (excess > 0) {
        funded.set(goal.id, openings.cut(goal.id, keep));
        trimCollected(
          collected,
          goal.id,
          day.date,
          excess,
          keep - spentOf(goal.id),
        );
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

    // An earmark has room for its goal's purchases that same day too, so a
    // gift for a goal pays what the goal spends past its target that day,
    // which unassigned money no longer covers (step 4).
    const spentToday = new Map(spent);
    for (const { goalId, cents } of day.purchases)
      spentToday.set(goalId, (spentToday.get(goalId) ?? 0) + cents);
    const earmarkedRest = day.netParts.map(() => 0);
    for (const { goalId, cents, part } of day.earmarks) {
      earmarkedRest[part] =
        (earmarkedRest[part] ?? 0) +
        fundUpTo(goalId, cents, (goal) =>
          goalRoomCents(goal, day.date, day.closingGoalIds, {
            funded,
            spent: spentToday,
          }),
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
      unassigned -= openings.open(day, part, unassigned, held);
      clampHeld();
      if (netCents > 0) {
        // A goal closing today still takes today's deposits: they come
        // before its purchase, and its closing gives back what it doesn't
        // spend.
        toGoalsToday += fundGoals(
          day,
          netCents,
          day.closingGoalIds,
          notYetCreated(part),
          true,
        );
      } else {
        unassigned += netCents;
        clampHeld();
        // An earmark that repaid an overspent goal can let held money go.
        if (held > 0 && totalOwed() < owedWhenHeld)
          fundGoals(day, 0, day.closingGoalIds, notYetCreated(part), true);
      }
    });
    rate.countDeposits(day.date, {
      netCents: day.netCents,
      dayCents: Math.max(
        0,
        parts.reduce((sum, cents) => sum + cents, 0),
      ),
      toGoalsCents: toGoalsToday,
      oneOffCents: day.oneOffCents,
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
    rate.endDay(day.date, held);
  }

  return ledgerGoalFundingFrom(balances, unassigned, rate, {
    collected,
    opened: openings.opened,
  });
}
