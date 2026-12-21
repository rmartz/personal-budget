"use client";

import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import { isTargetAboveCashCap } from "@/lib/goal-progress";

export interface TargetCashCapWarningProps {
  /** The ledger's cash cap; leave out for a ledger with none. */
  cashCap?: number;
  /** Lets the target input point at this warning with aria-describedby. */
  id: string;
  /** The target as typed in a goal form. */
  targetAmount: string;
}

/**
 * Warns, beside a goal form's target, that the target typed is above the
 * ledger's cash cap. A live region, so a screen reader hears it as it comes
 * and goes; an empty or partial number reads as 0, which is never above it.
 */
export function TargetCashCapWarning({
  cashCap,
  id,
  targetAmount,
}: TargetCashCapWarningProps) {
  return (
    <span id={id} role="status" className="inline-flex">
      {isTargetAboveCashCap(Number(targetAmount), cashCap) && (
        <GoalCashCapWarning cashCap={cashCap} />
      )}
    </span>
  );
}
