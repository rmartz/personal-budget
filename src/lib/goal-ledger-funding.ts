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
 *    below zero; the rest joins the day's net (step 3). Its room counts the
 *    goal's purchases that day, so it pays what they spend past the target.
 * 3. The day's net, leaving out purchases for `goals` (`goalLinkOf`; a
 *    purchase for any other goal is a plain expense), settles on the
 *    ledger's unassigned money. The whole deposit counts, whether the cash
 *    cap keeps it in cash or sends it to investments. A positive net first
 *    refills unassigned money that is below zero (an overspent ledger, or
 *    spending that ate into goal money). Then it is held as unassigned
 *    money until unassigned money matches what every goal and budget has
 *    overspent (#759 UAT). The rest flows to the goals open that day
 *    (`isGoalOpenOn`) or closing that day, each up to its cap, and to the
 *    closed goals still owed for their purchases (`closedSince`), through
 *    `reflowToLedgerGoals`. The closed goals still owed rank first, then
 *    the others as they stood (`ledgerReflowRecipients`). An overspent
 *    goal takes only its normal share, which repays it; the hold shrinks by
 *    as much, and that much of the held money flows on too. Budgets alike.
 *    A goal deleted that day while it still owes takes none (step 6 settles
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
 * whatever day that is dated. The one exception is money held for
 * overspending (step 3): once let go, it flows to the goals sharing then,
 * even ones created after the deposit it came from, on a later day or later
 * the same day (#999).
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
  // The part of unassigned money held back for overspending (step 3): it
  // flows on as a deposit would once the overspending shrinks.
  let held = 0;
  // The part of `held` that came from deposits on earlier days that the
  // goal-ETA rate counts: it counts when it flows on. Money a closing gave
  // back was counted already, and an earmark's rest never counts.
  let heldFromDeposits = 0;
  // What the day's deposits put on hold, and what held money let go today
  // beyond `heldFromDeposits`: the end of the day settles both, once it
  // knows what the rate counts of the day's deposits.
  let heldToday = 0;
  let releasedToday = 0;
  // What was owed when money was last held: a zero release only runs once
  // that shrinks, so it never lets one more cent go on its own.
  let owedWhenHeld = 0;

  const balances = { funded, spent };
  const owed = (goalId: string) => owedCents(goalId, balances);
  const totalOwed = () => goals.reduce((sum, goal) => sum + owed(goal.id), 0);
  const capOn = (goal: BudgetLedgerSavingsGoal, date: CalendarDay) =>
    goalCapCents(goal, date, spent.get(goal.id) ?? 0);
  // Unassigned money can fall below what is held: the held part shrinks too.
  const clampHeld = () => {
    held = Math.min(held, Math.max(0, unassigned));
    heldFromDeposits = Math.min(heldFromDeposits, held);
  };

  // A goal deleted while it still owes takes no more deposits: what it owes
  // comes out of unassigned money, as a deposit later refills.
  const settleDeleted = (goalId: string) => {
    const debt = owed(goalId);
    if (debt === 0) return;
    unassigned -= debt;
    // Money held for the debt settles it, before free money does.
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
  // be held, so they let that much more flow. Returns what was offered to
  // the goals, taken or not, at most `cents`. The goals created later that
  // day take no share (#1039). Held money flows to the goals sharing when it
  // is let go, even ones created after the deposit it came from.
  // A goal leaving that day always takes its share (`leavingGoalIds`).
  // `fromDeposits` says `cents` is the day's deposits, which the goal-ETA
  // rate counts once they flow.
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
      notYetCreated.length === 0
        ? goals
        : goals.filter((goal) => !notYetCreated.includes(goal.id)),
      day.date,
      closingToday,
      balances,
      day.leavingGoalIds,
    );
    const outcome = (flowing: number) => {
      const shares = reflowToLedgerGoals(recipients, flowing);
      let given = 0;
      let repaid = 0;
      for (const [id, share] of Object.entries(shares)) {
        given += share;
        repaid += Math.min(share, owed(id));
      }
      const slack = free + available - given - (owedNow - repaid);
      return { given, shares, slack };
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
    const { given, shares } = outcome(low);
    for (const [id, share] of Object.entries(shares))
      funded.set(id, (funded.get(id) ?? 0) + share);
    unassigned = free + available - given;
    held = available - low;
    owedWhenHeld = totalOwed();
    // Held deposits from earlier days that flow now count as offered today,
    // for the goal-ETA deposit rate; held money a closing gave back doesn't
    // count again. What flows beyond them waits for the day's own count.
    const released = Math.max(0, low - (cents - refill));
    const fromHeld = Math.min(heldFromDeposits, released);
    heldFromDeposits -= fromHeld;
    releasedToday += released - fromHeld;
    if (fromHeld > 0) inflows.push({ date: day.date, amount: fromHeld / 100 });
    if (fromDeposits) heldToday += Math.max(0, cents - refill - low);
    heldFromDeposits = Math.min(heldFromDeposits, held);
    return Math.min(low, cents - refill);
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
    if (release > 0) {
      funded.set(goalId, spent.get(goalId) ?? 0);
      fundGoals(day, release, closingToday);
    }
  };

  for (const day of ledgerEventDays(goals, transactions)) {
    heldToday = 0;
    releasedToday = 0;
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
          fundGoals(day, 0, day.closingGoalIds, notYetCreated(part));
      }
    });
    // Only what the ordinary deposits would have offered on their own, over
    // the whole day, so splitting it never changes the rate: they refill
    // unassigned money before one-off money and the rest of an earmark do,
    // and a negative earmark takes away from them.
    const dayCents = Math.max(
      0,
      parts.reduce((sum, cents) => sum + cents, 0),
    );
    const refill = dayCents - toGoalsToday;
    const counted = Math.min(day.netCents, dayCents) - day.oneOffCents;
    const offered = Math.max(0, counted - refill);
    if (offered > 0) inflows.push({ date: day.date, amount: offered / 100 });
    // Of what the day's deposits put on hold, only what the rate would have
    // counted without the hold counts once it flows: one-off money and an
    // earmark's rest never do.
    const countable = Math.max(
      0,
      Math.max(0, counted - (refill - heldToday)) - offered,
    );

    for (const { goalId, cents } of day.purchases)
      spend(day.date, goalId, cents);

    const isLeaving = (goalId: string) => day.leavingGoalIds.includes(goalId);
    for (const goalId of day.closingGoalIds.filter((id) => !isLeaving(id)))
      close(day, goalId, day.leavingGoalIds);
    for (const { goalId, cents } of day.transfersOut)
      spend(day.date, goalId, cents);
    for (const goalId of day.leavingGoalIds) close(day, goalId, []);

    for (const goalId of day.deletedGoalIds) settleDeleted(goalId);

    // What the day held and let go again counts today; what it still holds
    // counts once it flows (`heldFromDeposits`), each up to `countable`.
    const releasedHere = Math.min(releasedToday, heldToday);
    const countedNow = Math.min(releasedHere, countable);
    if (countedNow > 0)
      inflows.push({ date: day.date, amount: countedNow / 100 });
    heldFromDeposits = Math.min(
      held,
      heldFromDeposits +
        Math.min(heldToday - releasedHere, countable - countedNow),
    );
  }

  return ledgerGoalFundingFrom(balances, unassigned, inflows);
}
