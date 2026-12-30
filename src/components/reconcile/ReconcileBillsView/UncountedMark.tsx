import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import type { UncountedReason } from "@/lib/firebase/schema/closed-months";

const MARKS = {
  inBalance: { hint: COPY.inBalanceHint, label: COPY.inBalance },
  notCovered: { hint: COPY.notCoveredHint, label: COPY.notCovered },
} as const satisfies Record<UncountedReason, { hint: string; label: string }>;

export interface UncountedMarkProps {
  reason: UncountedReason;
}

/** Marks a Bill payment the month lists but doesn't count, and says why. */
export function UncountedMark({ reason }: UncountedMarkProps) {
  const { hint, label } = MARKS[reason];
  return (
    <InfoTooltip
      className="text-xs whitespace-nowrap text-muted-foreground"
      label={hint}
    >
      {label}
    </InfoTooltip>
  );
}
