import type { CalendarDay } from "@/lib/calendar-day";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";

/**
 * Builds each goal's funding history as the ledger's replay runs
 * (`computeLedgerGoalFunding`): per day, by how much the goal's funding
 * changed, keyed by goal id, oldest first. A gain is money the day's
 * deposits, an earmark or an opening gave it; a loss is funding it gave back
 * to the ledger, on closing or when its cap came down. A day that left a
 * goal's funding as it was has no entry for it.
 */
export function goalFundingHistory() {
  const history: Record<string, GoalInflow[]> = {};

  return {
    history,
    /** Records the day's change, from each goal's funding in cents. */
    record: (
      date: CalendarDay,
      before: ReadonlyMap<string, number>,
      after: ReadonlyMap<string, number>,
    ) => {
      for (const [goalId, cents] of after) {
        const change = cents - (before.get(goalId) ?? 0);
        if (change !== 0) {
          (history[goalId] ??= []).push({ date, amount: change / 100 });
        }
      }
    },
  };
}
