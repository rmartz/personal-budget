"use client";

import type { ReactNode } from "react";

import { WORKED_FIGURE_ROW_COPY as COPY } from "@/components/reconcile/WorkedFigureRow/WorkedFigureRow.copy";
import { cn } from "@/lib/utils";

export interface WorkedFigureRowProps {
  /** Classes for the row itself, such as a total's heavier rule. */
  className?: string;
  label: ReactNode;
  /**
   * Taken away from the rows above. A "−" before the label says so (screen
   * readers hear "Less"), so the amount keeps its own sign: positive in the
   * normal case, negative only when the figure itself is.
   */
  subtracted?: boolean;
  value: ReactNode;
  /** Classes for the amount alone, such as a warning colour. */
  valueClassName?: string;
}

/**
 * One row of a worked-figures list: a label and its amount, inside a `<dl>`.
 * Every worksheet on Reconcile builds its rows from this, so a subtracted row
 * reads the same way everywhere.
 */
export function WorkedFigureRow({
  className,
  label,
  subtracted = false,
  value,
  valueClassName,
}: WorkedFigureRowProps) {
  return (
    <div className={cn("flex justify-between px-4 py-2", className)}>
      <dt className="text-muted-foreground">
        {subtracted && (
          <>
            <span data-operator aria-hidden="true" className="mr-1.5">
              −
            </span>
            <span data-operator className="sr-only">
              {COPY.subtracted}
            </span>
          </>
        )}
        {label}
      </dt>
      <dd
        className={cn(
          "font-medium whitespace-nowrap tabular-nums",
          valueClassName,
        )}
      >
        {value}
      </dd>
    </div>
  );
}
