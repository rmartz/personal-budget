"use client";

import { useState } from "react";

import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { LEDGERS_PAGE_COPY } from "@/components/ledgers/copy";
import { LedgerListItem } from "@/components/ledgers/LedgerListItem";
import { LedgerListMobileItem } from "@/components/ledgers/LedgerListMobileItem";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { currencyFormatter } from "@/lib/formatters";
import { hasInvestmentSplit } from "@/lib/ledgers/investment-split";
import { totalLedgerBalance } from "@/lib/ledgers/ledger-totals";
import type { StartingParts } from "@/lib/ledgers/starting-balance";
import type { Ledger, UpdateLedgerInput } from "@/lib/types";

export interface LedgerListProps {
  ledgers: Ledger[];
  /** The ledgers failed to load. */
  hasError?: boolean;
  isLoading: boolean;
  onNewLedger: () => void;
  onEditLedger: (id: string, data: UpdateLedgerInput) => Promise<void>;
  /** Loads a ledger's starting balance parts for Edit ledger (#849). */
  onLoadStarting?: (ledger: Ledger) => Promise<StartingParts | undefined>;
  onDeleteLedger: (id: string) => void;
}

export function LedgerList({
  ledgers,
  hasError = false,
  isLoading,
  onNewLedger,
  onEditLedger,
  onLoadStarting,
  onDeleteLedger,
}: LedgerListProps) {
  const totalBalance = totalLedgerBalance(ledgers);
  // The phone list's row whose swipe actions are open: one at a time.
  const [swipeOpenId, setSwipeOpenId] = useState<string | undefined>();

  // The server gives every user at least one ledger, so an empty list means
  // the stored ledgers couldn't be read.
  const loadFailed = !isLoading && (hasError || ledgers.length === 0);
  const showSplit = ledgers.some(hasInvestmentSplit);

  const summaryLine = LEDGERS_PAGE_COPY.headerSummary(
    ledgers.length,
    currencyFormatter.format(totalBalance),
  );

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb current={LEDGERS_PAGE_COPY.title} />
      {/* Header: at phone width the buttons wrap below the title. */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {LEDGERS_PAGE_COPY.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {LEDGERS_PAGE_COPY.tagline}
          </p>
          {!isLoading && !loadFailed && (
            <p className="mt-1 text-sm text-muted-foreground">{summaryLine}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* eslint-disable-next-line @typescript-eslint/no-empty-function */}
          <Button variant="outline" onClick={() => {}}>
            {LEDGERS_PAGE_COPY.importButton}
          </Button>
          <Button onClick={onNewLedger}>
            {LEDGERS_PAGE_COPY.addLedgerButton}
          </Button>
        </div>
      </div>

      {/* Loading state */}
      {isLoading ? (
        <Card>
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      ) : loadFailed ? (
        <p role="alert" className="text-sm text-destructive">
          {LEDGERS_PAGE_COPY.loadError}
        </p>
      ) : (
        <>
          {/* Desktop table — hidden on mobile */}
          {/* Below the page's full width the table scrolls inside its card,
              so no column is cut off. */}
          <Card className="hidden overflow-hidden md:block">
            <div className="relative overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <th className="w-[30%] px-4 py-3">
                      {LEDGERS_PAGE_COPY.columnLedger}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {LEDGERS_PAGE_COPY.columnCash}
                    </th>
                    {showSplit && (
                      <>
                        <th className="px-4 py-3 text-right">
                          {LEDGERS_PAGE_COPY.columnInvestment}
                        </th>
                        <th className="w-[25%] px-4 py-3">
                          {LEDGERS_PAGE_COPY.columnCapUsage}
                        </th>
                      </>
                    )}
                    <th className="px-4 py-3 text-right">
                      {LEDGERS_PAGE_COPY.columnTotal}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {LEDGERS_PAGE_COPY.columnGoals}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {LEDGERS_PAGE_COPY.columnActivity}
                    </th>
                    <th className="px-4 py-3" />
                    {/* The rows' chevrons. */}
                    <th className="pr-4" />
                  </tr>
                </thead>
                <tbody>
                  {ledgers.map((ledger) => (
                    <LedgerListItem
                      key={ledger.id}
                      isOnlyLedger={ledgers.length === 1}
                      ledger={ledger}
                      showSplit={showSplit}
                      onEdit={onEditLedger}
                      onLoadStarting={onLoadStarting}
                      onDelete={onDeleteLedger}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile layout — hidden on desktop */}
          <div className="md:hidden">
            {/* Hero row */}
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  {LEDGERS_PAGE_COPY.mobileTotalLabel}
                </p>
                <p className="font-mono text-3xl font-semibold">
                  {currencyFormatter.format(totalBalance)}
                </p>
              </div>
              <span className="rounded-full border px-3 py-1 text-sm text-muted-foreground">
                {LEDGERS_PAGE_COPY.ledgerCount({ count: ledgers.length })}
              </span>
            </div>

            {/* Card list */}
            <Card className="overflow-hidden">
              <ul>
                {ledgers.map((ledger, index) => (
                  <LedgerListMobileItem
                    key={ledger.id}
                    ledger={ledger}
                    isLast={index === ledgers.length - 1}
                    isOnlyLedger={ledgers.length === 1}
                    onEdit={onEditLedger}
                    onLoadStarting={onLoadStarting}
                    onDelete={onDeleteLedger}
                    swipeOpen={swipeOpenId === ledger.id}
                    onSwipeOpenChange={(open) => {
                      setSwipeOpenId((current) =>
                        open
                          ? ledger.id
                          : current === ledger.id
                            ? undefined
                            : current,
                      );
                    }}
                  />
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
