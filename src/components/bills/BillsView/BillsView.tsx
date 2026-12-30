"use client";

import { BILLS_VIEW_COPY as COPY } from "@/components/bills/BillsView/BillsView.copy";
import { BillsViewRow } from "@/components/bills/BillsView/BillsViewRow";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BillEntry } from "@/lib/bills/bill-entry";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface BillsViewProps {
  /** Undefined until the accounts load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Every Ledger's Bills, each Ledger's together (`listBills`). */
  bills: BillEntry[];
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  /** The Bills failed to load. */
  hasError?: boolean;
  /** The Bills are still loading. */
  isLoading?: boolean;
  /** Absent while there is no Ledger to add a Bill to. */
  onAdd?: () => void;
  onDelete: (entry: BillEntry) => void;
  onEdit: (entry: BillEntry) => void;
}

/** Every Ledger's Bills (#1291, design section 6), grouped by Ledger. */
export function BillsView({
  accounts,
  bills,
  cards,
  hasError = false,
  isLoading = false,
  onAdd,
  onDelete,
  onEdit,
}: BillsViewProps) {
  const isReady = !isLoading && !hasError;
  const swipeRow = useSwipeOpenRow();
  const byNextDue = bills.toSorted(
    (a, b) =>
      a.facts.nextPayment.dueOn.localeCompare(b.facts.nextPayment.dueOn) ||
      a.bill.name.localeCompare(b.bill.name),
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
            {byNextDue.map((entry) => (
              <BillsViewRow
                key={entry.bill.id}
                entry={entry}
                onDelete={() => {
                  onDelete(entry);
                }}
                onEdit={() => {
                  onEdit(entry);
                }}
                swipe={swipeRow(entry.bill.id)}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
