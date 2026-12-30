import { InfoTooltip } from "@/components/info-tooltip";
import { ReconcileBillHolds } from "@/components/reconcile/ReconcileBillHolds";
import { RECONCILE_CLOSED_INPUTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileClosedInputsView.copy";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type { ClosedMonthExpenseRow } from "@/lib/firebase/schema/closed-months";
import { formatCurrency } from "@/lib/formatters";
import type { NamedBillHold } from "@/lib/reconciliation/month-bills";

export interface ReconcileClosedBillsProps {
  heading: string;
  /** What each account held for Bills; none for a month closed before it. */
  holds: NamedBillHold[];
  rows: ClosedMonthExpenseRow[];
}

const ROW = "flex items-center gap-3 text-sm";

interface PaymentFiguresProps {
  row: ClosedMonthExpenseRow;
}

/** What follows a row's name: its date, its marks and its amount. */
function PaymentFigures({ row }: PaymentFiguresProps) {
  return (
    <>
      {row.dueOn !== undefined && (
        <span className="text-xs text-muted-foreground">
          {formatCalendarDayNoYear(row.dueOn)}
        </span>
      )}
      {row.estimated && (
        <InfoTooltip
          className="text-xs text-muted-foreground"
          label={COPY.estimatedHint}
        >
          {COPY.estimatedMarker}
        </InfoTooltip>
      )}
      <span>{formatCurrency(row.amount)}</span>
    </>
  );
}

/**
 * A closed month's Bills, each once with its payments under it, and what its
 * accounts held for Bills. A month closed
 * before #1291 has one row a Bill, with no date.
 */
export function ReconcileClosedBills({
  heading,
  holds,
  rows,
}: ReconcileClosedBillsProps) {
  const bills = Map.groupBy(rows, ({ billId, id }) => billId ?? id);
  return (
    <section>
      <h3 className="text-sm font-semibold">{heading}</h3>
      <ul aria-label={heading} className="mt-3 space-y-2">
        {[...bills].map(([billId, payments]) => {
          const [first] = payments;
          if (first === undefined) return null;
          return payments.length === 1 ? (
            <li key={billId} className={ROW}>
              <span className="min-w-0 flex-1 break-words">{first.name}</span>
              <PaymentFigures row={first} />
            </li>
          ) : (
            <li key={billId}>
              <span className="text-sm break-words">{first.name}</span>
              <ul aria-label={first.name} className="mt-1 space-y-1">
                {payments.map((payment) => (
                  <li key={payment.id} className={`${ROW} justify-end`}>
                    <PaymentFigures row={payment} />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        <ReconcileBillHolds holds={holds} isClosed />
      </div>
    </section>
  );
}
