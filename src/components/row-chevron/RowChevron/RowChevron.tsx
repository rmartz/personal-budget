import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export interface RowChevronProps {
  className?: string;
}

/**
 * The right chevron at the end of a list row that opens something, such as
 * a Ledger or an expense (#1207). Decorative: the row's link names where it
 * goes.
 */
export function RowChevron({ className }: RowChevronProps) {
  return (
    <ChevronRight
      aria-hidden="true"
      className={cn("size-4 shrink-0 text-muted-foreground", className)}
      // eslint-disable-next-line no-restricted-syntax -- RowChevron is the one place that draws the chevron.
      data-row-chevron
    />
  );
}
