"use client";

import { GOAL_FUNDING_HISTORY_COPY as COPY } from "@/components/goal-purchase/copy";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCalendarDay } from "@/lib/calendar-day";
import { currencyFormatter } from "@/lib/formatters";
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
 * "−" before its label (screen readers hear "Less"), as subtracted figures do
 * elsewhere.
 */
export function GoalFundingHistory({ entries }: GoalFundingHistoryProps) {
  return (
    <Card>
      <CardHeader className="px-4 pb-2">
        <CardTitle className="text-sm font-semibold">{COPY.title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {entries.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-muted-foreground">
            {COPY.empty}
          </p>
        ) : (
          <ul>
            {entries.map((entry, index) => (
              <li
                // A day can list a deposit for the goal and its share both.
                key={`${entry.date}-${String(index)}`}
                className="flex items-start justify-between gap-4 border-t px-4 py-2 text-sm"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-medium">
                    {entry.kind === "returned" && (
                      <>
                        <span aria-hidden="true" className="mr-1.5">
                          −
                        </span>
                        <span className="sr-only">{COPY.less}</span>
                      </>
                    )}
                    {entry.kind === "earmark"
                      ? entry.description
                      : KIND_LABEL[entry.kind]}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatCalendarDay(entry.date)}
                  </span>
                </div>
                <span className="shrink-0 font-mono tabular-nums">
                  {currencyFormatter.format(Math.abs(entry.amount))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
