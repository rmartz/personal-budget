"use client";

import { GOALS_LIST_COPY } from "@/components/goals/copy";
import { GOALS_SORTS, type GoalsSort } from "@/components/goals/goals-sort";
import { Button } from "@/components/ui/button";

const SORT_LABEL: Record<GoalsSort, string> = {
  eta: GOALS_LIST_COPY.sortByEta,
  priority: GOALS_LIST_COPY.sortByPriority,
};

export interface GoalsSortControlProps {
  sort: GoalsSort;
  onSortChange: (sort: GoalsSort) => void;
}

/** The Open Goals tab's sort buttons, the picked one pressed (#1067). */
export function GoalsSortControl({
  sort,
  onSortChange,
}: GoalsSortControlProps) {
  return (
    <div
      role="group"
      aria-label={GOALS_LIST_COPY.sortGroupLabel}
      className="flex items-center gap-1 self-end"
    >
      {GOALS_SORTS.map((option) => (
        <Button
          key={option}
          size="sm"
          variant={option === sort ? "secondary" : "ghost"}
          aria-pressed={option === sort}
          onClick={() => {
            onSortChange(option);
          }}
        >
          {SORT_LABEL[option]}
        </Button>
      ))}
    </div>
  );
}
