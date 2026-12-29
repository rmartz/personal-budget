"use client";

import { useState } from "react";

import { DELETE_HISTORY_ENTRY_DIALOG_COPY as COPY } from "@/components/investments/DeleteHistoryEntryDialog/DeleteHistoryEntryDialog.copy";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCalendarDay } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { HoldingHistoryEvent } from "@/lib/investment-trades/holding-history";

export interface DeleteHistoryEntryDialogProps {
  /** The trade, or the entered value, to delete. */
  event: HoldingHistoryEvent;
  /** Undefined for a trade of a holding since deleted. */
  holdingName: string | undefined;
  onClose: () => void;
  onConfirm: () => Promise<unknown>;
}

function messageFor(event: HoldingHistoryEvent, holding: string): string {
  if (event.kind === "value") {
    return COPY.valueMessage({
      amount: formatCurrency(event.entry.value),
      date: formatCalendarDay(event.entry.date),
      holding,
    });
  }
  const trade = {
    amount: formatCurrency(event.trade.amount),
    date: formatCalendarDay(event.trade.date),
    holding,
  };
  return event.trade.kind === "buy"
    ? COPY.purchaseMessage(trade)
    : COPY.saleMessage(trade);
}

/**
 * Confirms deleting a trade or an entered value from a holding's history
 * (#1277), naming which one. Mount it to open it.
 */
export function DeleteHistoryEntryDialog({
  event,
  holdingName,
  onClose,
  onConfirm,
}: DeleteHistoryEntryDialogProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleConfirm() {
    setHasFailed(false);
    setIsDeleting(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      setHasFailed(true);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <DialogRoot
      open
      onOpenChange={(open) => {
        if (!open && !isDeleting) onClose();
      }}
    >
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>
            {event.kind === "trade" ? COPY.tradeTitle : COPY.valueTitle}
          </DialogTitle>
          <p className="mt-3 text-sm text-muted-foreground">
            {messageFor(event, holdingName ?? COPY.removedHolding)}
          </p>

          {hasFailed && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {event.kind === "trade"
                ? COPY.deleteTradeError
                : COPY.deleteValueError}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={onClose}
            >
              {COPY.cancelButton}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void handleConfirm()}
            >
              {isDeleting ? COPY.deletingButton : COPY.confirmButton}
            </Button>
          </div>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
