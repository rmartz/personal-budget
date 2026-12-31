import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_CLOSED_BILLS_COPY as COPY } from "@/components/reconcile/ReconcileClosedBills/ReconcileClosedBills.copy";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type { ClosedMonthExpenseRow } from "@/lib/firebase/schema/closed-months";
import { formatCurrency } from "@/lib/formatters";
import type { NearbyHold } from "@/lib/reconciliation/reconciliation-types";

export interface ReconcileClosedBillsProps {
  heading: string;
  /** What the month held for each payment, by its id, where it may be less. */
  held?: Record<string, NearbyHold>;
  rows: ClosedMonthExpenseRow[];
}

const ROW = "flex items-center gap-3 text-sm";

interface PaymentFiguresProps {
  held: NearbyHold | undefined;
  row: ClosedMonthExpenseRow;
}

/** What follows a row's name: its date, its marks and its amount. */
function PaymentFigures({ held, row }: PaymentFiguresProps) {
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
      {row.paid === true && (
        <InfoTooltip
          className="text-xs text-muted-foreground"
          label={row.held === true ? COPY.paidHeldHint : COPY.paidHint}
        >
          {COPY.paidMarker}
        </InfoTooltip>
      )}
      {held !== undefined && held.amount < row.amount && (
        <span className="text-xs text-muted-foreground">
          {COPY.heldMarker({ held: formatCurrency(held.amount) })}
        </span>
      )}
      <span>{formatCurrency(row.amount)}</span>
    </>
  );
}

interface ClosedBillProps {
  held: Record<string, NearbyHold>;
  payments: ClosedMonthExpenseRow[];
}

/** A Bill's name with its payment beside it, or its payments under it. */
function ClosedBill({ held, payments }: ClosedBillProps) {
  const [first] = payments;
  if (first === undefined) return undefined;
  return payments.length === 1 ? (
    <li className={ROW}>
      <span className="min-w-0 flex-1 break-words">{first.name}</span>
      <PaymentFigures held={held[first.id]} row={first} />
    </li>
  ) : (
    <li>
      <span className="text-sm break-words">{first.name}</span>
      <ul aria-label={first.name} className="mt-1 space-y-1">
        {payments.map((payment) => (
          <li key={payment.id} className={`${ROW} justify-end`}>
            <PaymentFigures held={held[payment.id]} row={payment} />
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * A closed month's Bills, each once with its payments under it. A month
 * closed before #1291 has one row a Bill, with no date.
 */
export function ReconcileClosedBills({
  heading,
  held = {},
  rows,
}: ReconcileClosedBillsProps) {
  const bills = Map.groupBy(rows, ({ billId, id }) => billId ?? id);
  return (
    <section>
      <h3 className="text-sm font-semibold">{heading}</h3>
      <ul aria-label={heading} className="mt-3 space-y-2">
        {[...bills].map(([billId, payments]) => (
          <ClosedBill key={billId} held={held} payments={payments} />
        ))}
      </ul>
    </section>
  );
}
