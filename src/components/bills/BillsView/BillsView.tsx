"use client";

import { BILLS_VIEW_COPY as COPY } from "@/components/bills/BillsView/BillsView.copy";
import { BillsViewRow } from "@/components/bills/BillsView/BillsViewRow";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BillEntry } from "@/lib/bills/bill-entry";
import { compareMonthlyCost } from "@/lib/budgets/monthly-cost-order";
import type { CalendarDay } from "@/lib/dates";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface BillsViewProps {
  /** For what pays each Bill; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Every Ledger's Bills (`listBills`). */
  bills: BillEntry[];
  /** Undefined until they load. */
  cards: CreditCard[] | undefined;
  /** The Bills failed to load. */
  hasError?: boolean;
  /** The Bills are still loading. */
  isLoading?: boolean;
  /** Absent while there is no Ledger to add a Bill to. */
  onAdd?: () => void;
  onDelete: (entry: BillEntry) => void;
  onEdit: (entry: BillEntry) => void;
  /** Whether a due day needs its year is told from it. */
  today: CalendarDay;
}

/** Every Ledger's Bills in one list (#1291), the highest monthly cost first (#1446). */
export function BillsView({
  accounts,
  bills,
  cards,
  hasError = false,
  isLoading = false,
  onAdd,
  onDelete,
  onEdit,
  today,
}: BillsViewProps) {
  const isReady = !isLoading && !hasError;
  const swipeRow = useSwipeOpenRow();
  const byMonthlyCost = bills.toSorted((a, b) =>
    compareMonthlyCost(a.bill, b.bill),
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <PageBreadcrumb current={COPY.title} />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{COPY.title}</h1>
        {onAdd !== undefined && (
          <Button type="button" onClick={onAdd}>
            {COPY.addButton}
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground">{COPY.tagline}</p>

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {COPY.loadError}
        </p>
      )}

      {isLoading && !hasError && (
        <p className="text-sm text-muted-foreground">{COPY.loading}</p>
      )}

      {isReady && bills.length === 0 && (
        <p className="text-sm text-muted-foreground">{COPY.emptyState}</p>
      )}

      {isReady && bills.length > 0 && (
        <Card className="overflow-hidden py-0">
          <ul aria-label={COPY.title} className="divide-y">
            {byMonthlyCost.map((entry) => (
              <BillsViewRow
                key={entry.bill.id}
                accounts={accounts}
                cards={cards}
                entry={entry}
                onDelete={() => {
                  onDelete(entry);
                }}
                onEdit={() => {
                  onEdit(entry);
                }}
                swipe={swipeRow(entry.bill.id)}
                today={today}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
