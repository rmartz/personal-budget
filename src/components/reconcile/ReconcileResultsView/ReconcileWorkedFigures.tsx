"use client";

import { ChevronRight } from "lucide-react";
import { type ReactNode, useId } from "react";

import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export interface ReconcileWorkedFiguresProps {
  children: ReactNode;
  /** The card's heading, so each card's button is named for its card. */
  headingId: string;
}

/**
 * The figures behind a Reconcile card's outcome, collapsed until asked for.
 * Whether it is open is the view's own state, not saved anywhere.
 */
export function ReconcileWorkedFigures({
  children,
  headingId,
}: ReconcileWorkedFiguresProps) {
  const triggerId = useId();
  return (
    <Collapsible className="border-t">
      <CollapsibleTrigger
        id={triggerId}
        aria-labelledby={`${triggerId} ${headingId}`}
        className="group flex w-full items-center gap-1 rounded-sm px-4 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform group-data-[panel-open]:rotate-90"
        />
        {COPY.workedFigures}
      </CollapsibleTrigger>
      <CollapsibleContent className="divide-y border-t">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
