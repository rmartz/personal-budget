"use client";

import { Pencil, Trash2 } from "lucide-react";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow/LedgerTransactionRow";
import { TRANSACTION_ACTIONS_CELL } from "@/components/ledger-transactions/narrow-table";
import {
  HOVER_ROW_ACTIONS_CELL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface LedgerTransactionActionsCellProps {
  transaction: LedgerTransactionRowData;
  /** Show Edit and Delete: a starting balance or goal transfer has none. */
  hasActions: boolean;
  onDelete: (transaction: LedgerTransactionRowData) => void;
  onEdit?: ((transaction: LedgerTransactionRowData) => void) | undefined;
}

/**
 * A transaction's Edit and Delete. With a pointer that can hover, they float
 * over the row's end only while it is hovered or holds keyboard focus, as in
 * the goals table. Touch screens keep the actions column (#850).
 */
export function LedgerTransactionActionsCell({
  transaction: tx,
  hasActions,
  onDelete,
  onEdit,
}: LedgerTransactionActionsCellProps) {
  return (
    <td
      className={cn(
        TRANSACTION_ACTIONS_CELL,
        "bg-card text-right",
        HOVER_ROW_ACTIONS_CELL,
      )}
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
            aria-label={LEDGER_TRANSACTION_LIST_COPY.deleteAriaLabel({
              description: tx.description,
            })}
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
