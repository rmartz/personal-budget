import {
  ReconcileBillDetail,
  ReconcileBillName,
} from "@/components/reconcile/ReconcileBillsView/ReconcileBillHeading";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import {
  formatCalendarDayNoYear,
  formatIsoMonthName,
  shiftIsoMonth,
} from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { MonthBill } from "@/lib/reconciliation/month-bills";

export interface UpcomingBillsProps {
  /** The payments due in the month after `month`. */
  bills: MonthBill[];
  /** `YYYY-MM`: the month being reconciled. */
  month: string;
}

/** The next month's Bills, to read only: they aren't closed with this one. */
export function UpcomingBills({ bills, month }: UpcomingBillsProps) {
  return (
    <section className="space-y-2 rounded-lg border border-dashed p-3">
      <div>
        <h3 className="text-sm font-semibold">{COPY.upcomingHeading}</h3>
        <p className="text-xs text-muted-foreground">
          {COPY.upcomingNote({
            dueIn: formatIsoMonthName(shiftIsoMonth(month, 1)),
            month: formatIsoMonthName(month),
          })}
        </p>
      </div>
      <ul aria-label={COPY.upcomingHeading} className="space-y-2">
        {bills.map((bill) => (
          <li key={bill.billId} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <ReconcileBillName bill={bill} />
              <ReconcileBillDetail
                parts={[
                  bill.payments
                    .map(({ date }) => formatCalendarDayNoYear(date))
                    .join(", "),
                  bill.ledgerName,
                  bill.accountName,
                ]}
              />
            </div>
            <span className="shrink-0 text-right text-sm">
              {bill.payments.some(({ estimated }) => estimated) && (
                <span className="mr-1 text-xs text-muted-foreground">
                  {COPY.estimatedMarker}
                </span>
              )}
              {formatCurrency(
                bill.payments.reduce((sum, { amount }) => sum + amount, 0),
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
