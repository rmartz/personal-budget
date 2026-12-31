import { GoalFieldWarning } from "@/components/savings-goals/GoalFieldWarning";
import { SPEND_OUTCOME_NOTE_COPY as COPY } from "@/components/spend-outcome/SpendOutcomeNote/SpendOutcomeNote.copy";
import { type CalendarDay, formatCalendarDayNoYear } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { SpendOutcome } from "@/lib/ledgers/spend-outcome";

export interface SpendOutcomeNoteProps {
  /** Lets the amount input point at these notes with aria-describedby. */
  id?: string;
  outcome: SpendOutcome;
  /** The Budget it is spent from, which `outcome.budgetOver` is about. */
  budgetName?: string;
  /**
   * The day that Budget's next period starts, when it repeats faster than
   * monthly (#1307): spending over comes out of that one.
   */
  budgetNextOn?: CalendarDay;
}

/**
 * Says, before a spend is saved, what it does past what the Ledger and its
 * Budget hold (#1217). Only cash going below zero is a warning; drawing on
 * the invested share or going over a Budget is a neutral note. Each gives
 * the next step. The warning takes the place of the Investments note, even
 * when it is about a later day (#1298). The Budget note comes first, so it
 * sits right under the Budget select. Show it only when
 * `spendNeedsNote(outcome)`.
 */
export function SpendOutcomeNote({
  id,
  outcome,
  budgetName,
  budgetNextOn,
}: SpendOutcomeNoteProps) {
  return (
    <div id={id} className="flex flex-col gap-1">
      {outcome.budgetOver > 0 && budgetName !== undefined && (
        <p role="status" className="text-xs text-muted-foreground">
          {budgetNextOn === undefined
            ? COPY.budgetOver({
                amount: formatCurrency(outcome.budgetOver),
                budget: budgetName,
              })
            : COPY.budgetOverPeriod({
                amount: formatCurrency(outcome.budgetOver),
                budget: budgetName,
                day: formatCalendarDayNoYear(budgetNextOn),
              })}
        </p>
      )}
      {outcome.belowZero > 0 ? (
        <GoalFieldWarning>
          {COPY.belowZero({ amount: formatCurrency(outcome.belowZero) })}
        </GoalFieldWarning>
      ) : (
        outcome.fromInvested > 0 && (
          <p role="status" className="text-xs text-muted-foreground">
            {COPY.fromInvested({
              amount: formatCurrency(outcome.fromInvested),
            })}
          </p>
        )
      )}
    </div>
  );
}
