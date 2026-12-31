"use client";

import { useId } from "react";

import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import {
  LedgerFundingTabs,
  type LedgerFundingTabsProps,
} from "@/components/ledger-detail/LedgerGoalsSummary/LedgerFundingTabs";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export interface LedgerGoalsSummaryProps extends LedgerFundingTabsProps {
  /** Show a placeholder while the goals load. */
  isLoading?: boolean;
  /** Leave the list out, as after a failed load with nothing to show. */
  hideList?: boolean;
  /** Opens Add bill (#1291); without it, no button. */
  onAddBill?: () => void;
  onAddBudget: () => void;
  onAddGoal: () => void;
}

/**
 * What a ledger funds: its budgets, goals and Bills, on two tabs
 * (`LedgerFundingTabs`). The buttons add any kind from either tab.
 */
export function LedgerGoalsSummary({
  isLoading = false,
  hideList = false,
  onAddBill,
  onAddBudget,
  onAddGoal,
  ...tabsProps
}: LedgerGoalsSummaryProps) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <SectionHeader
        actions={
          // The same size as the page header's Add expense and Add deposit
          // (#1072).
          <>
            {onAddBill !== undefined && (
              <Button variant="outline" onClick={onAddBill}>
                {LEDGER_GOALS_SUMMARY_COPY.addBillButton}
              </Button>
            )}
            <Button variant="outline" onClick={onAddBudget}>
              {LEDGER_GOALS_SUMMARY_COPY.addBudgetButton}
            </Button>
            <Button onClick={onAddGoal}>
              {LEDGER_GOALS_SUMMARY_COPY.addGoalButton}
            </Button>
          </>
        }
      >
        <h2 id={headingId} className="text-xl font-semibold tracking-tight">
          {LEDGER_GOALS_SUMMARY_COPY.title}
        </h2>
      </SectionHeader>
      {isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        !hideList && <LedgerFundingTabs {...tabsProps} />
      )}
    </section>
  );
}
