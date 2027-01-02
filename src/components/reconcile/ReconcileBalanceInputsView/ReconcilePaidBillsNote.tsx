import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { RECONCILE_BALANCE_INPUTS_COPY as COPY } from "@/components/reconcile/ReconcileBalanceInputsView/ReconcileBalanceInputsView.copy";
import { formatCurrency } from "@/lib/formatters";
import type { MarkedPaidBills } from "@/lib/reconciliation/month-bills";

export interface ReconcilePaidBillsNoteProps {
  /** Absent when the account paid none that its balance must be after. */
  bills?: MarkedPaidBills;
  hasBalance: boolean;
  id: string;
  name: string;
}

/**
 * Which paid Bills an account's balance must be entered after (#1352). It is a
 * warning when the balance is from before one was marked paid (#1384): the
 * cash stays held until the balance is entered again or confirmed.
 */
export function ReconcilePaidBillsNote({
  bills,
  hasBalance,
  id,
  name,
}: ReconcilePaidBillsNoteProps) {
  const isOutdated = bills?.isBalanceOutdated === true && hasBalance;
  const amount = formatCurrency(bills?.amount ?? 0);

  return (
    <NoteSlot>
      <div>
        {/* Always here, so a screen reader hears the warning when it shows: the
            box that brings it is further down the page. */}
        <span role="status">
          {isOutdated && (
            <>
              <span
                id={id}
                aria-hidden
                className="text-amber-700 dark:text-amber-400"
              >
                {COPY.outdatedHint({ amount })}
              </span>
              <span className="sr-only">
                {COPY.outdatedStatus({ amount, name })}
              </span>
            </>
          )}
        </span>
        {bills !== undefined && !isOutdated && (
          <span id={id}>{COPY.paidBillsHint({ amount })}</span>
        )}
      </div>
    </NoteSlot>
  );
}
