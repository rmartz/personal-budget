"use client";

import { EXPENSE_HISTORY_DIALOG_COPY as COPY } from "@/components/expenses/ExpenseHistoryDialog/ExpenseHistoryDialog.copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatIsoMonthLong } from "@/lib/dates";
import {
  type ReconciliationExpense,
  ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";
import { currencyFormatter } from "@/lib/formatters";
import type { ExpenseHistory } from "@/lib/reconciliation/expense-history";

export interface ExpenseHistoryDialogViewProps {
  /** The expense whose history is open; the dialog is closed without one. */
  expense: ReconciliationExpense | undefined;
  hasError: boolean;
  /** Undefined until it loads. */
  history: ExpenseHistory | undefined;
  onClose: () => void;
}

const MESSAGE = "mt-3 text-sm text-muted-foreground";

export function ExpenseHistoryDialogView({
  expense,
  hasError,
  history,
  onClose,
}: ExpenseHistoryDialogViewProps) {
  const months = history?.months ?? [];
  const hasAmounts = months.some(({ amount }) => amount !== undefined);

  return (
    <DialogRoot
      open={expense !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="max-h-[90dvh] overflow-y-auto">
          <DialogTitle className="break-words">
            {COPY.title(expense?.name ?? "")}
          </DialogTitle>

          {hasError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {COPY.loadError}
            </p>
          )}

          {!history && !hasError && <p className={MESSAGE}>{COPY.loading}</p>}

          {history && !hasAmounts && (
            <p className={MESSAGE}>
              {expense?.type === ReconciliationExpenseType.NotSetAside
                ? COPY.notRecorded
                : COPY.empty}
            </p>
          )}

          {hasAmounts && (
            <ul className="mt-4 space-y-2 text-sm">
              {months.map(({ amount, estimated, month, recordedName }) => (
                <li key={month} className="flex items-baseline gap-3">
                  <span className="min-w-0 flex-1 break-words">
                    {formatIsoMonthLong(month)}
                    {recordedName !== undefined && (
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        {COPY.recordedAs(recordedName)}
                      </span>
                    )}
                  </span>
                  {estimated && (
                    <InfoTooltip
                      className="text-xs text-muted-foreground"
                      label={COPY.estimatedHint}
                    >
                      {COPY.estimatedMarker}
                    </InfoTooltip>
                  )}
                  {amount === undefined ? (
                    <span className="text-muted-foreground">
                      <span aria-hidden="true">{COPY.noAmount}</span>
                      <span className="sr-only">{COPY.noAmountLabel}</span>
                    </span>
                  ) : (
                    <span className="tabular-nums">
                      {currencyFormatter.format(amount)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {history?.average !== undefined && (
            <p className="mt-3 flex justify-between gap-3 border-t pt-3 text-sm font-medium">
              <span>
                {months.some(({ estimated }) => estimated)
                  ? COPY.averageWithoutEstimates
                  : COPY.average}
              </span>
              <span className="tabular-nums">
                {currencyFormatter.format(history.average)}
              </span>
            </p>
          )}

          <div className="mt-6 flex justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              {COPY.closeButton}
            </Button>
          </div>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
