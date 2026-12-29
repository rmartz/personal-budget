"use client";

import { HOVER_ROW_ACTIONS_CELL } from "@/components/row-actions/hover-row-actions";
import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import {
  GOALS_ACTIONS_CELL,
  GOALS_ACTIONS_SPACE,
  GOALS_CELL,
  GOALS_WIDE_ONLY_CELL,
} from "@/components/savings-goals/goals-table";
import { cn } from "@/lib/utils";

export interface GoalsTableHeadProps {
  /** Budgets are listed too: the headings name both. */
  listsBudgets: boolean;
}

/**
 * The Budgets & Goals table's headings. In a narrow card Progress and
 * Target are hidden with their columns, as is Priority (#1262).
 */
export function GoalsTableHead({ listsBudgets }: GoalsTableHeadProps) {
  return (
    <thead>
      <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {/* The drag handles' column (#1171). */}
        <th className="w-0 p-0 pl-1">
          <span className="sr-only">
            {SAVINGS_GOAL_LIST_COPY.columnReorder}
          </span>
        </th>
        <th className={cn(GOALS_WIDE_ONLY_CELL, "text-center")}>
          {SAVINGS_GOAL_LIST_COPY.columnPriority}
        </th>
        <th className={GOALS_CELL}>
          {listsBudgets
            ? SAVINGS_GOAL_LIST_COPY.columnNameWithBudgets
            : SAVINGS_GOAL_LIST_COPY.columnName}
        </th>
        <th className={cn(GOALS_CELL, "text-right")}>
          {listsBudgets
            ? SAVINGS_GOAL_LIST_COPY.columnAvailableWithBudgets
            : SAVINGS_GOAL_LIST_COPY.columnFunded}
        </th>
        <th className={GOALS_WIDE_ONLY_CELL}>
          {SAVINGS_GOAL_LIST_COPY.columnProgress}
        </th>
        {/* Target comes last: what a goal has and how far along it is
            matter most (#826 UAT). */}
        <th className={cn(GOALS_WIDE_ONLY_CELL, "text-right")}>
          {listsBudgets
            ? SAVINGS_GOAL_LIST_COPY.columnTargetWithBudgets
            : SAVINGS_GOAL_LIST_COPY.columnTarget}
        </th>
        {/* With a pointer that can hover, the heading holds the column open
            for the rows' actions, so they never cover a figure (#1302). Its
            text is for screen readers only. Opaque, like the actions cells, so scrolled
            cells don't show through. */}
        <th
          className={cn(
            GOALS_ACTIONS_CELL,
            "bg-linear-to-r from-muted/50 to-muted/50 p-0",
            HOVER_ROW_ACTIONS_CELL,
          )}
        >
          <span className="sr-only">
            {SAVINGS_GOAL_LIST_COPY.columnActions}
          </span>
          <div aria-hidden="true" className={GOALS_ACTIONS_SPACE} />
        </th>
      </tr>
    </thead>
  );
}
