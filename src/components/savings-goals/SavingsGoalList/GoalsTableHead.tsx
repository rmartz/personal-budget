"use client";

import { HOVER_ROW_ACTIONS_CELL } from "@/components/row-actions/hover-row-actions";
import { SAVINGS_GOAL_LIST_COPY as COPY } from "@/components/savings-goals/copy";
import {
  GOALS_ACTIONS_CELL,
  GOALS_ACTIONS_SPACE,
  GOALS_CELL,
  GOALS_WIDE_ONLY_CELL,
} from "@/components/savings-goals/goals-table";
import { cn } from "@/lib/utils";

export interface GoalsTableHeadProps {
  /** What the rows are, which the headings name. */
  lists: GoalsTableContent;
}

type GoalsTableContent = "bills" | "budgets-goals" | "goals";

const COLUMNS = {
  bills: {
    amount: COPY.columnSetAside,
    name: COPY.columnNameBill,
    progress: COPY.columnNextPayment,
    target: COPY.columnRepeats,
  },
  "budgets-goals": {
    amount: COPY.columnAvailableWithBudgets,
    name: COPY.columnNameWithBudgets,
    progress: COPY.columnProgress,
    target: COPY.columnTargetWithBudgets,
  },
  goals: {
    amount: COPY.columnFunded,
    name: COPY.columnName,
    progress: COPY.columnProgress,
    target: COPY.columnTarget,
  },
} satisfies Record<GoalsTableContent, Record<string, string>>;

/**
 * The headings of a Ledger's Budgets & Goals table, or of its Bills table
 * (#1346). Bills can't be dragged, so theirs has no column for the handles or
 * for Priority (#1446). In a narrow card the Priority column and the last two
 * are hidden (#1262).
 */
export function GoalsTableHead({ lists }: GoalsTableHeadProps) {
  const columns = COLUMNS[lists];
  return (
    <thead>
      <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {lists !== "bills" && (
          <>
            {/* The drag handles' column (#1171). */}
            <th className="w-0 p-0 pl-1">
              <span className="sr-only">{COPY.columnReorder}</span>
            </th>
            <th className={cn(GOALS_WIDE_ONLY_CELL, "text-center")}>
              {COPY.columnPriority}
            </th>
          </>
        )}
        <th className={GOALS_CELL}>{columns.name}</th>
        <th className={cn(GOALS_CELL, "text-right")}>{columns.amount}</th>
        <th className={GOALS_WIDE_ONLY_CELL}>{columns.progress}</th>
        {/* Target comes last: what a goal has and how far along it is
            matter most (#826 UAT). */}
        <th className={cn(GOALS_WIDE_ONLY_CELL, "text-right")}>
          {columns.target}
        </th>
        {/* With a pointer that can hover, the heading holds the column open
            for the rows' actions, so they never cover a figure (#1302). Its
            text is for screen readers only. On touch screens it is opaque, as
            the actions cells are. */}
        <th
          className={cn(
            GOALS_ACTIONS_CELL,
            "bg-linear-to-r from-muted/50 to-muted/50 p-0",
            HOVER_ROW_ACTIONS_CELL,
          )}
        >
          <span className="sr-only">{COPY.columnActions}</span>
          <div aria-hidden="true" className={GOALS_ACTIONS_SPACE} />
        </th>
      </tr>
    </thead>
  );
}
