"use client";

import { TriangleAlert } from "lucide-react";

import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";
import { currencyFormatter } from "@/lib/formatters";
import { isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

/**
 * The ledger a goal's target is checked against. Its name comes with its cap,
 * so the warning can always say which ledger it means.
 */
export interface CashCapLedger {
  /** The ledger's cash cap; undefined for a ledger with none. */
  cashCap: number | undefined;
  name: string;
}

export interface TargetCashCapWarningProps {
  /** The goal's ledger; leave out when there is none to check against. */
  ledger?: CashCapLedger;
  /** Sets the text size to match the form's validation messages. */
  className?: string;
  /** Lets the target input point at this warning with aria-describedby. */
  id: string;
  /** The target as typed in a goal form. */
  targetAmount: string;
}

/**
 * Warns, under a goal form's target input, that the target typed is above the
 * ledger's cash cap. Laid out like a validation message and styled like
 * `GoalFieldWarning`, and it never blocks saving. Unlike that one it stays in
 * the page as a live region, so a screen reader hears the warning as it comes
 * and goes; when empty it cancels the field's gap, so nothing shifts. An empty
 * or partial number reads as 0, which is never above the cap.
 */
export function TargetCashCapWarning({
  className,
  id,
  ledger,
  targetAmount,
}: TargetCashCapWarningProps) {
  const cashCap = ledger?.cashCap;
  return (
    <p
      id={id}
      role="status"
      className={cn(
        "flex items-start gap-1.5 text-xs text-amber-700 empty:-mt-1 dark:text-amber-400",
        className,
      )}
    >
      {ledger !== undefined &&
        isTargetAboveCashCap(Number(targetAmount), cashCap) && (
          <>
            <TriangleAlert
              aria-hidden="true"
              className="mt-px size-3.5 shrink-0"
            />
            <span>
              {TARGET_CASH_CAP_WARNING_COPY.message({
                cashCap: currencyFormatter.format(cashCap),
                ledgerName: ledger.name,
              })}
            </span>
          </>
        )}
    </p>
  );
}
