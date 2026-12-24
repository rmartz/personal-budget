"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  LEDGER_LIST_MOBILE_ITEM_COPY,
  LEDGERS_PAGE_COPY,
} from "@/components/ledgers/copy";
import { LedgerRowActionsView } from "@/components/ledgers/LedgerRowActions";
import { OverspentLabel } from "@/components/ledgers/OverspentLabel";
import { SwipeReveal } from "@/components/swipe-reveal/SwipeReveal";
import { Bar } from "@/components/ui/bar";
import { createDialogHandle } from "@/components/ui/dialog";
import { currencyFormatter } from "@/lib/formatters";
import type { StartingParts } from "@/lib/ledgers/starting-balance";
import {
  isInvestmentNegative,
  isOverspent,
} from "@/lib/reconciliation/ledger-balance";
import type { Ledger, UpdateLedgerInput } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface LedgerListMobileItemProps {
  ledger: Ledger;
  /** The last row in the list, which has no divider below it. */
  isLast?: boolean;
  /** The user has no other ledger. */
  isOnlyLedger?: boolean;
  onEdit: (id: string, data: UpdateLedgerInput) => Promise<void>;
  /** Loads a ledger's starting balance parts for Edit ledger (#849). */
  onLoadStarting?: (ledger: Ledger) => Promise<StartingParts | undefined>;
  onDelete: (id: string) => void;
  /** Its swipe actions are revealed; the list keeps one row open at most. */
  swipeOpen?: boolean;
  onSwipeOpenChange: (open: boolean) => void;
}

/** A full-height swipe action, easy to hit with a thumb. */
const SWIPE_ACTION =
  "flex w-20 items-center justify-center text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/** One ledger in the list's mobile layout. */
export function LedgerListMobileItem({
  ledger,
  isLast = false,
  isOnlyLedger = false,
  onEdit,
  onLoadStarting,
  onDelete,
  swipeOpen = false,
  onSwipeOpenChange,
}: LedgerListMobileItemProps) {
  // Edit and Delete open from the swipe actions as well as the "…" menu.
  const [editHandle] = useState(createDialogHandle);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const ledgerTotal = ledger.cashBalance + ledger.investmentBalance;
  const overspent = isOverspent(ledger.cashBalance);
  const capUsagePercent =
    ledger.cashCap != null && ledger.cashCap > 0
      ? (ledger.cashBalance / ledger.cashCap) * 100
      : 0;

  // The name link stretches over the whole item (its ::after fills the
  // swipe's sliding row), so tapping anywhere opens the ledger. The chevron
  // shows that it does (#1207). On touch screens a left swipe reveals Edit
  // and Delete in place of the "…" menu.
  return (
    <li className={cn(!isLast && "border-b")}>
      <SwipeReveal
        actions={
          <>
            <button
              type="button"
              aria-label={LEDGER_LIST_MOBILE_ITEM_COPY.swipeEditAriaLabel({
                name: ledger.name,
              })}
              className={cn(SWIPE_ACTION, "bg-muted text-foreground")}
              onClick={() => {
                editHandle.open(null);
              }}
            >
              {LEDGER_LIST_MOBILE_ITEM_COPY.swipeEdit}
            </button>
            <button
              type="button"
              aria-label={LEDGER_LIST_MOBILE_ITEM_COPY.swipeDeleteAriaLabel({
                name: ledger.name,
              })}
              className={cn(SWIPE_ACTION, "bg-destructive text-white")}
              onClick={() => {
                setDeleteDialogOpen(true);
              }}
            >
              {LEDGER_LIST_MOBILE_ITEM_COPY.swipeDelete}
            </button>
          </>
        }
        open={swipeOpen}
        onOpenChange={onSwipeOpenChange}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/ledgers/${ledger.id}`}
                className="font-medium wrap-anywhere after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                {ledger.name}
              </Link>
              {overspent && <OverspentLabel />}
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {LEDGER_LIST_MOBILE_ITEM_COPY.cash(
                currencyFormatter.format(ledger.cashBalance),
              )}
              {/* A negative invested balance (#1137) shows too, in red. */}
              {ledger.investmentBalance !== 0 && (
                <span
                  className={cn(
                    isInvestmentNegative(ledger.investmentBalance) &&
                      "text-destructive",
                  )}
                >
                  {LEDGER_LIST_MOBILE_ITEM_COPY.invested(
                    currencyFormatter.format(ledger.investmentBalance),
                  )}
                </span>
              )}
            </span>
            {ledger.cashCap != null && (
              <Bar
                value={capUsagePercent}
                className="max-w-[120px]"
                aria-label={LEDGERS_PAGE_COPY.capUsageBarLabel(ledger.name)}
              />
            )}
          </div>
          <div className="ml-auto flex flex-col items-end gap-1">
            <span
              className={cn(
                "font-mono text-sm font-medium",
                overspent && "text-destructive",
              )}
            >
              {currencyFormatter.format(ledgerTotal)}
            </span>
            {!!ledger.goalsCount && (
              <span className="text-xs text-muted-foreground">
                {LEDGER_LIST_MOBILE_ITEM_COPY.goals(ledger.goalsCount)}
              </span>
            )}
          </div>
          {/* Above the name link, which stretches over the whole item. The
          "…" menu shows for a mouse; touch screens swipe instead. */}
          <div className="relative z-10 shrink-0">
            <LedgerRowActionsView
              deleteDialogOpen={deleteDialogOpen}
              editHandle={editHandle}
              isOnlyLedger={isOnlyLedger}
              ledger={ledger}
              menuClassName="pointer-coarse:hidden"
              onDeleteConfirm={() => {
                setDeleteDialogOpen(false);
                onDelete(ledger.id);
              }}
              onDeleteDialogOpenChange={setDeleteDialogOpen}
              onDeleteMenuClick={() => {
                setDeleteDialogOpen(true);
              }}
              onEdit={onEdit}
              onLoadStarting={onLoadStarting}
            />
          </div>
          <ChevronRight
            aria-hidden="true"
            className="ml-1 size-4 shrink-0 text-muted-foreground"
            data-row-chevron
          />
        </div>
      </SwipeReveal>
    </li>
  );
}
