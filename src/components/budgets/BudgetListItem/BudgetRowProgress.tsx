"use client";

import { BUDGET_LIST_ITEM_COPY as COPY } from "@/components/budgets/BudgetListItem/BudgetListItem.copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { Bar } from "@/components/ui/bar";
import type { BudgetFigures } from "@/lib/budgets/budget-figures";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const NOTE = "text-xs text-muted-foreground";

export interface BudgetRowProgressProps {
  budget: FundedBudget;
  figures: BudgetFigures;
  /**
   * The copy shown under the name in a narrow card, rather than in its own
   * cell: it is marked `data-budget-left-narrow`, not `data-budget-left`.
   */
  narrow?: boolean;
}

/**
 * A budget row's bar and what it is setting aside for next month: its
 * collection less this month's spending ahead, which the tooltip explains
 * (#1037 UAT), or all of its collection when it repeats faster than monthly,
 * with what that one keeps for its later periods (#1307).
 */
export function BudgetRowProgress({
  budget,
  figures,
  narrow = false,
}: BudgetRowProgressProps) {
  const collecting = formatCurrency(figures.collectingAmount);
  // A budget with no cap (#1082) measures against its monthly amount.
  const cap =
    budget.targetAmount === undefined
      ? undefined
      : formatCurrency(budget.targetAmount);
  // Spending ahead comes off a faster Budget's next period (#1307), not its
  // next month, so its row says so beside what is available.
  const spentAhead =
    figures.spentAheadAmount > 0 && budget.period === undefined;
  const spentAheadText = formatCurrency(figures.spentAheadAmount);
  const nextMonth = formatCurrency(figures.nextMonthAmount);
  // Under the name in a narrow card it wraps, so the table fits (#1262).
  const noteClassName = cn(NOTE, !narrow && "whitespace-nowrap");
  const nextMonthTarget =
    budget.period?.nextMonthTarget ?? budget.monthlyAmount;
  const isCovered = nextMonthTarget !== undefined && nextMonthTarget <= 0;
  const barText =
    nextMonthTarget === undefined
      ? // Only a budget saved before allowances lacks both amounts, and
        // every such budget has a cap; the read refuses one with neither.
        COPY.capValueText(figures.fundedPercent, cap ?? COPY.uncappedLabel)
      : isCovered
        ? COPY.nextMonthCovered
        : COPY.monthlyValueText(
            figures.fundedPercent,
            formatCurrency(nextMonthTarget),
          );

  return (
    <div
      className="flex flex-col items-start gap-1"
      data-budget-left={narrow ? undefined : ""}
      data-budget-left-narrow={narrow ? "" : undefined}
    >
      {/* Spending ahead is taken out of next month's collection, in the
          goals' neutral grey, never a warning (#1037 UAT). */}
      <Bar
        value={figures.fundedPercent - figures.spentAheadPercent}
        owed={figures.spentAheadPercent}
        aria-valuetext={
          spentAhead
            ? COPY.spentAheadValueText(barText, spentAheadText)
            : barText
        }
        className="min-w-12 max-w-24"
      />
      {spentAhead ? (
        <InfoTooltip
          label={COPY.spentAheadHint(collecting, spentAheadText)}
          className={noteClassName}
        >
          <span>{COPY.collectingLabel(nextMonth)}</span>
        </InfoTooltip>
      ) : (
        <span className={noteClassName}>
          {isCovered && figures.collectingAmount <= 0
            ? COPY.nextMonthCovered
            : COPY.collectingLabel(collecting)}
        </span>
      )}
      {/* Beside next month's money, not what is left, so it never reads as
          money to spend (#1307). */}
      {figures.keptAmount > 0 && (
        <span className={noteClassName}>
          {COPY.keptLabel({ amount: formatCurrency(figures.keptAmount) })}
        </span>
      )}
    </div>
  );
}
