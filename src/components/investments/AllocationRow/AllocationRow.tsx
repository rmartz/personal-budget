"use client";

import Link from "next/link";

import { allocationShareText } from "@/components/investments/allocation-share-text";
import { TARGET_ALLOCATION_COPY } from "@/components/investments/copy";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { holdingDetailPath } from "@/lib/investment-trades/holding-detail-path";
import {
  type CurrentShare,
  roundTenth,
} from "@/lib/reconciliation/current-allocation";

export interface AllocationRowProps {
  account: InvestmentAccount;
  /**
   * This month's stored values are loaded, so Update value can open with
   * them filled in.
   */
  canUpdateValue?: boolean;
  /**
   * Whether to show how far the share is from the target: false when the
   * shares cover only some holdings.
   */
  compareWithTarget?: boolean;
  /** The holding has a value recorded this month, so Update it. */
  isValueRecorded?: boolean;
  /**
   * The month the current shares come from, written out; undefined when there
   * are none, so the row shows its target only.
   */
  month: string | undefined;
  onDelete: (account: InvestmentAccount) => void;
  onEdit: (account: InvestmentAccount) => void;
  /** Opens this month's value for the holding (#993). */
  onUpdateValue: (account: InvestmentAccount) => void;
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
  canUpdateValue = false,
  compareWithTarget = false,
  isValueRecorded = false,
  month,
  onDelete,
  onEdit,
  onUpdateValue,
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
      <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <Link
          href={holdingDetailPath(account.id)}
          className="min-w-0 font-medium break-words hover:underline"
        >
          {account.name}
        </Link>
        <div className="flex shrink-0 items-center gap-2 sm:justify-end">
          <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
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
            disabled={!canUpdateValue}
            aria-label={TARGET_ALLOCATION_COPY.valueActionLabel({
              isRecorded: isValueRecorded,
              name: account.name,
            })}
            onClick={() => {
              onUpdateValue(account);
            }}
          >
            {TARGET_ALLOCATION_COPY.valueActionButton({
              isRecorded: isValueRecorded,
            })}
          </Button>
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
