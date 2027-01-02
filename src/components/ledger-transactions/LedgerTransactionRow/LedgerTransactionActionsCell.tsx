"use client";

import { Pencil, Trash2 } from "lucide-react";

import { billPaymentToSkip } from "@/components/ledger-transactions/bill-payment";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow/LedgerTransactionRow";
import {
  ACTIONS_CELL_BG,
  TRANSACTION_ACTIONS_CELL,
} from "@/components/ledger-transactions/narrow-table";
import {
  HOVER_ROW_ACTIONS_CELL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import { HIDDEN_ON_TOUCH_SCREENS } from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Its highlight darkens the row's tint, where a grey one would hardly show. */
const ACTION_BUTTON = cn(HIDDEN_ON_TOUCH_SCREENS, "hover:bg-foreground/8");

export interface LedgerTransactionActionsCellProps {
  transaction: LedgerTransactionRowData;
  /** Show Edit and Delete: a starting balance or goal transfer has none. */
  hasActions: boolean;
  /** On a starting balance's tinted row: the cell takes the row's tint. */
  isStartingBalance?: boolean;
  onDelete: (transaction: LedgerTransactionRowData) => void;
  onEdit?: ((transaction: LedgerTransactionRowData) => void) | undefined;
}

/**
 * A transaction's Edit and Delete. With a pointer that can hover, they float
 * over the row's end only while it is hovered or holds keyboard focus. Touch
 * screens swipe the row to them instead, so there the buttons are hidden,
 * though still reached by keyboard.
 */
export function LedgerTransactionActionsCell({
  transaction: tx,
  hasActions,
  isStartingBalance = false,
  onDelete,
  onEdit,
}: LedgerTransactionActionsCellProps) {
  return (
    <td
      className={cn(
        TRANSACTION_ACTIONS_CELL,
        "text-right",
        isStartingBalance
          ? ACTIONS_CELL_BG.startingBalance
          : ACTIONS_CELL_BG.row,
        HOVER_ROW_ACTIONS_CELL,
      )}
      data-transaction-actions-cell
    >
      {hasActions && (
        <div
          className={cn(
            "flex items-center justify-end gap-1",
            HOVER_ROW_ACTIONS_PANEL,
          )}
          data-transaction-actions
        >
          {onEdit !== undefined && (
            <Button
              variant="ghost"
              size="icon-sm"
              className={ACTION_BUTTON}
              aria-label={LEDGER_TRANSACTION_LIST_COPY.editAriaLabel({
                description: tx.description,
              })}
              onClick={() => {
                onEdit(tx);
              }}
            >
              <Pencil aria-hidden="true" className="size-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className={ACTION_BUTTON}
            aria-label={
              billPaymentToSkip(tx) === undefined
                ? LEDGER_TRANSACTION_LIST_COPY.deleteAriaLabel({
                    description: tx.description,
                  })
                : LEDGER_TRANSACTION_LIST_COPY.skipAriaLabel({
                    description: tx.description,
                  })
            }
            onClick={() => {
              onDelete(tx);
            }}
          >
            <Trash2 aria-hidden="true" className="size-4 text-destructive" />
          </Button>
        </div>
      )}
    </td>
  );
}
