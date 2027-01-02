"use client";

import { GOAL_FUNDING_HISTORY_COPY as COPY } from "@/components/goal-purchase/copy";
import { WorkedFigureRow } from "@/components/reconcile/WorkedFigureRow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCalendarDay } from "@/lib/calendar-day";
import { formatCurrency } from "@/lib/formatters";
import type { GoalFundingEntry } from "@/lib/goal-funding-entries";

export interface GoalFundingHistoryProps {
  /** The goal's funding, a day at a time, newest first (`goalFundingEntries`). */
  entries: GoalFundingEntry[];
}

const KIND_LABEL: Record<
  Exclude<GoalFundingEntry["kind"], "earmark">,
  string
> = {
  ledger: COPY.ledger,
  moved: COPY.moved,
  opening: COPY.opening,
  returned: COPY.returned,
  share: COPY.share,
};

/**
 * What reached a goal, and what it gave back, day by day: its own part of
 * its ledger's deposits. Each amount reads positive; funding given back has a
 * "−" before its label (screen readers hear "Less"), through the same
 * `WorkedFigureRow` as every other subtracted figure.
 */
export function GoalFundingHistory({ entries }: GoalFundingHistoryProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="px-4 pb-2">
        <CardTitle className="text-sm font-semibold">{COPY.title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {entries.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-muted-foreground">
            {COPY.empty}
          </p>
        ) : (
          <dl className="text-sm">
            {entries.map((entry, index) => (
              <WorkedFigureRow
                // A day can list a deposit for the goal and its share both.
                key={`${entry.date}-${String(index)}`}
                className="alternating-row items-start gap-4 border-t"
                label={
                  <>
                    <span className="font-medium text-foreground">
                      {entry.kind === "earmark"
                        ? entry.description
                        : KIND_LABEL[entry.kind]}
                    </span>
                    <span className="block text-xs">
                      {formatCalendarDay(entry.date)}
                    </span>
                  </>
                }
                subtracted={entry.kind === "returned"}
                value={formatCurrency(Math.abs(entry.amount))}
              />
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
