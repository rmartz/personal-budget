"use client";

import { allocationShareText } from "@/components/investments/allocation-share-text";
import { TARGET_ALLOCATION_COPY } from "@/components/investments/copy";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import {
  type CurrentShare,
  roundTenth,
} from "@/lib/reconciliation/current-allocation";

export interface AllocationRowProps {
  account: InvestmentAccount;
  /**
   * Whether to show how far the share is from the target: false when the
   * shares cover only some holdings.
   */
  compareWithTarget?: boolean;
  /**
   * The month the current shares come from, written out; undefined when there
   * are none, so the row shows its target only.
   */
  month: string | undefined;
  onDelete: (account: InvestmentAccount) => void;
  onEdit: (account: InvestmentAccount) => void;
  /** Undefined when the holding had no balance saved for the month. */
  share: CurrentShare | undefined;
  /**
   * The holding's target as its share of all the targets, which differs from
   * the target set when the targets don't total 100% (#1138).
   */
  targetShare: number;
}

/** A holding's target, and its current share when a month has been saved. */
export function AllocationRow({
  account,
  compareWithTarget = false,
  month,
  onDelete,
  onEdit,
  share,
  targetShare,
}: AllocationRowProps) {
  const shareText = allocationShareText({ compareWithTarget, month, share });
  // Targets are scaled only when they don't total 100%; then the share is
  // rounded for display, with the target as set beside it.
  const isScaled = targetShare !== account.targetPercent;
  const shownShare = isScaled ? roundTenth(targetShare) : targetShare;
  const shownTarget =
    month === undefined
      ? `${String(shownShare)}%`
      : TARGET_ALLOCATION_COPY.targetLabel(shownShare);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0 font-medium break-words">{account.name}</span>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">
            {isScaled
              ? TARGET_ALLOCATION_COPY.scaledTarget(
                  shownTarget,
                  account.targetPercent,
                )
              : shownTarget}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={TARGET_ALLOCATION_COPY.editLabel(account.name)}
            onClick={() => {
              onEdit(account);
            }}
          >
            {TARGET_ALLOCATION_COPY.editButton}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={TARGET_ALLOCATION_COPY.deleteLabel(account.name)}
            onClick={() => {
              onDelete(account);
            }}
          >
            {TARGET_ALLOCATION_COPY.deleteButton}
          </Button>
        </div>
      </div>
      {month === undefined ? (
        <Bar
          value={targetShare}
          aria-label={TARGET_ALLOCATION_COPY.barLabel(account.name)}
        />
      ) : (
        <Bar
          value={share?.percent ?? 0}
          marker={targetShare}
          aria-label={TARGET_ALLOCATION_COPY.currentBarLabel(account.name)}
        />
      )}
      {shareText !== undefined && (
        <p className="text-xs text-muted-foreground">{shareText}</p>
      )}
    </div>
  );
}
