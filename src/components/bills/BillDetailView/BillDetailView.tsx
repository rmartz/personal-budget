"use client";

import Link from "next/link";

import { BILL_DETAIL_VIEW_COPY as COPY } from "@/components/bills/BillDetailView/BillDetailView.copy";
import { BillNotFound } from "@/components/bills/BillDetailView/BillNotFound";
import { BillPayments } from "@/components/bills/BillDetailView/BillPayments";
import { BillSummary } from "@/components/bills/BillSummary";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { ledgerTabHref } from "@/components/ledger-detail/ledger-tab";
import { Button } from "@/components/ui/button";
import type { BillHistory, BillPaymentRecord } from "@/lib/bills/bill-entry";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface BillDetailViewProps {
  /** Undefined until the accounts load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  /** The Bill failed to load. */
  hasError?: boolean;
  /** The Bill's Ledger failed to load, so its payments can't be edited. */
  hasLedgerError?: boolean;
  /** Undefined while loading, after a failed load, or when none has the ID. */
  history: BillHistory | undefined;
  /** The Bill is still loading. */
  isLoading?: boolean;
  onDelete: () => void;
  onEdit: () => void;
  /** Absent until the Bill's Ledger is read. */
  onEditPayment?: (payment: BillPaymentRecord) => void;
  onSkipPayment: (payment: BillPaymentRecord) => void;
}

/**
 * One Bill: what its list row shows, then its payments from its Ledger, each
 * of which can be edited or skipped here as on the Ledger's page (#1323).
 */
export function BillDetailView({
  accounts,
  cards,
  hasError = false,
  hasLedgerError = false,
  history,
  isLoading = false,
  onDelete,
  onEdit,
  onEditPayment,
  onSkipPayment,
}: BillDetailViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <PageBreadcrumb
        ancestors={[{ href: "/bills", label: COPY.breadcrumbParent }]}
        current={history?.bill.name}
      />

      {history !== undefined && (
        <>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
                {history.bill.name}
              </h1>
              <Link
                href={ledgerTabHref(history.bill.ledgerId, "bills")}
                className="text-sm text-muted-foreground wrap-anywhere hover:underline"
              >
                {history.ledgerName}
              </Link>
              <BillSummary
                accounts={accounts}
                cards={cards}
                className="mt-1 text-sm"
                entry={history}
              />
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="button" variant="outline" onClick={onEdit}>
                {COPY.editButton}
              </Button>
              <Button type="button" variant="outline" onClick={onDelete}>
                {COPY.deleteButton}
              </Button>
            </div>
          </div>
          <BillPayments
            hasLedgerError={hasLedgerError}
            onEdit={onEditPayment}
            onSkip={onSkipPayment}
            payments={history.payments}
          />
        </>
      )}

      {history === undefined && hasError && (
        <p role="alert" className="text-sm text-destructive">
          {COPY.loadError}
        </p>
      )}

      {history === undefined && !hasError && isLoading && (
        <p className="text-sm text-muted-foreground">{COPY.loading}</p>
      )}

      {history === undefined && !hasError && !isLoading && <BillNotFound />}
    </div>
  );
}
