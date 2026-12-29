"use client";

import { useId } from "react";

import { BILL_DETAIL_VIEW_COPY as COPY } from "@/components/bills/BillDetailView/BillDetailView.copy";
import { InfoTooltip } from "@/components/info-tooltip";
import type { BillPaymentRecord } from "@/lib/bills/bill-entry";
import { formatCalendarDay } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";

export interface BillPaymentsProps {
  /** Latest first. */
  payments: BillPaymentRecord[];
}

/** A Bill's payments, as its Ledger has them, those to come first. */
export function BillPayments({ payments }: BillPaymentsProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        {COPY.paymentsTitle}
      </h2>
      {payments.length === 0 ? (
        <p className="text-sm text-muted-foreground">{COPY.noPayments}</p>
      ) : (
        <ul
          aria-labelledby={headingId}
          className="divide-y rounded-lg border text-sm"
        >
          {payments.map(({ amount, date, estimated, id, isPosted }) => (
            <li key={id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1">{formatCalendarDay(date)}</span>
              {!isPosted && (
                <span className="text-xs text-muted-foreground">
                  {COPY.scheduledMarker}
                </span>
              )}
              {estimated && (
                <InfoTooltip
                  className="text-xs text-muted-foreground"
                  label={COPY.estimatedHint}
                >
                  {COPY.estimatedMarker}
                </InfoTooltip>
              )}
              <span>{formatCurrency(amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
