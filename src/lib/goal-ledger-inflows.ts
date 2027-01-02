import type { CalendarDay } from "@/lib/calendar-day";
import type { LedgerEventDay } from "@/lib/goal-ledger-events";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { goalFundingHistory } from "@/lib/goal-ledger-history";

/** What one flow of money to the goals did, for the deposit rate. */
interface GoalFlow {
  /** Money held earlier that reached the goals. */
  released: number;
  /** What of the day's deposits this flow put on hold. */
  newlyHeld: number;
  /** All the money held after the flow. */
  held: number;
}

/** What the day's deposits did, once its parts have settled. */
interface DayDeposits {
  /** The day's parts summed with their earmark rests, at least zero. */
  dayCents: number;
  /** What the parts offered the goals. */
  toGoalsCents: number;
}

/**
 * The replay's day: its net deposits, earmarks left out, and its one-off
 * deposits (`isOneOffDeposit`), which never count.
 */
type DepositDay = Pick<LedgerEventDay, "date" | "netCents" | "oneOffCents">;

/**
 * Builds the goal-ETA deposit rate's `inflows` as the replay runs. Each plain
 * deposit counts once, when it reaches the goals: on its day, or, held for
 * overspending, on the day it is let go. One-off money, an earmark's rest and
 * what a closing gives back never count. `budgetInflows` holds, the same way, what
 * budgets collected of the day's plain deposits. `history` holds each goal's
 * funding history (`goalFundingHistory`): how much the day changed `funded`,
 * the replay's funding in cents, which it reads at the start and end of each
 * day.
 */
export function goalInflowTracker(funded: ReadonlyMap<string, number>) {
  const inflows: GoalInflow[] = [];
  // What budgets collected of each day's deposits, apart from `inflows`.
  const budgetInflows: GoalInflow[] = [];
  // What budgets collected today as its deposits were shared, with what else
  // flowed with them (an earmark's rest, held money let go).
  let takenToday = 0;
  // The part of the held money that came from deposits on earlier days that
  // the rate counts: it counts when it flows on.
  let heldFromDeposits = 0;
  // What the day's deposits put on hold, and what held money let go today
  // beyond `heldFromDeposits`: `endDay` settles both, once `countDeposits`
  // knows what the rate counts of the day's deposits.
  let heldToday = 0;
  let releasedToday = 0;
  let countable = 0;
  const history = goalFundingHistory();
  // Each goal's funding as the day started.
  let fundedAtStart: ReadonlyMap<string, number> = new Map();
  const push = (date: CalendarDay, cents: number) => {
    if (cents > 0) inflows.push({ date, amount: cents / 100 });
  };
  // Held money can shrink: what came from deposits shrinks with it.
  const clamp = (held: number) => {
    heldFromDeposits = Math.min(heldFromDeposits, held);
  };

  return {
    inflows,
    budgetInflows,
    history: history.history,
    clamp,
    /** What budgets collected as the day's deposits were shared. */
    collected: (cents: number) => {
      takenToday += cents;
    },
    startDay: () => {
      fundedAtStart = new Map(funded);
      takenToday = 0;
      heldToday = 0;
      releasedToday = 0;
    },
    /** Held deposits from earlier days that flow now count today. */
    flowed: (date: CalendarDay, { released, newlyHeld, held }: GoalFlow) => {
      const fromHeld = Math.min(heldFromDeposits, released);
      heldFromDeposits -= fromHeld;
      releasedToday += released - fromHeld;
      push(date, fromHeld);
      heldToday += newlyHeld;
      clamp(held);
    },
    /**
     * Counts only what the other deposits would have offered on their own,
     * over the whole day, so splitting it never changes the rate: they
     * refill unassigned money before one-off money and the rest of an
     * earmark do, and a negative earmark takes away from them. One-off money
     * comes off after the earmark's rest is weighed, so a negative rest
     * still takes away from the ordinary deposits.
     */
    countDeposits: (
      { date, netCents, oneOffCents }: DepositDay,
      day: DayDeposits,
    ) => {
      const refill = day.dayCents - day.toGoalsCents;
      const counted = Math.min(netCents, day.dayCents) - oneOffCents;
      const offered = Math.max(0, counted - refill);
      push(date, offered);
      // The budgets collected from the deposits only what is left of them
      // once they refilled unassigned money: the rest came from an
      // earmark's rest or from money let go. The budgets collect ahead of
      // the hold, as `countable` below also has it.
      const refilled = Math.max(0, refill - takenToday - heldToday);
      const fromDeposits = Math.min(
        takenToday,
        Math.max(0, counted - offered - refilled),
      );
      if (fromDeposits > 0)
        budgetInflows.push({ date, amount: fromDeposits / 100 });
      // Of what the day's deposits put on hold, only what the rate would
      // have counted without the hold counts once it flows: one-off money
      // and an earmark's rest never do.
      countable = Math.max(
        0,
        Math.max(0, counted - (refill - heldToday)) - offered,
      );
    },
    /**
     * What the day held and let go again counts today; what it still holds
     * counts once it flows, each up to what `countDeposits` found countable.
     */
    endDay: (date: CalendarDay, held: number) => {
      const releasedHere = Math.min(releasedToday, heldToday);
      const countedNow = Math.min(releasedHere, countable);
      push(date, countedNow);
      heldFromDeposits = Math.min(
        held,
        heldFromDeposits +
          Math.min(heldToday - releasedHere, countable - countedNow),
      );
      history.record(date, fundedAtStart, funded);
    },
  };
}
