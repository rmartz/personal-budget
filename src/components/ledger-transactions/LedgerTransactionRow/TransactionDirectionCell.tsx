"use client";

import { ArrowRightLeft, type LucideIcon } from "lucide-react";

import {
  MoneyInIcon,
  MoneyOutIcon,
} from "@/components/ledger-transactions/LedgerTransactionRow/direction-icons";
import {
  type TransactionDirection,
  transactionDirectionOf,
} from "@/components/ledger-transactions/LedgerTransactionRow/transaction-direction";
import { TRANSACTION_DIRECTION_CELL } from "@/components/ledger-transactions/narrow-table";
import {
  MONEY_TONE_TEXT,
  moneyToneOf,
} from "@/components/money-tone/money-tone";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { cn } from "@/lib/utils";

const DIRECTION_ICONS: Record<TransactionDirection, LucideIcon | undefined> = {
  in: MoneyInIcon,
  moved: ArrowRightLeft,
  none: undefined,
  out: MoneyOutIcon,
};

export interface TransactionDirectionCellProps {
  transaction: Pick<
    BudgetLedgerTransaction,
    "amount" | "kind" | "transferId" | "type"
  >;
}

/**
 * A tinted strip down the row's left edge whose icon shows whether the
 * transaction is money in or out (#1427), blue for a deposit and yellow for an
 * expense (#1456). It fills the row's height, as a swipe's buttons do, but can't
 * be pressed. Its column is hidden from screen readers, which hear the same from
 * the row's type and signed amount.
 */
export function TransactionDirectionCell({
  transaction,
}: TransactionDirectionCellProps) {
  const direction = transactionDirectionOf(transaction);
  const Icon = DIRECTION_ICONS[direction];
  return (
    <td
      aria-hidden="true"
      className={cn(
        TRANSACTION_DIRECTION_CELL,
        // A starting balance's row has a tint of its own, which this darkens.
        transaction.kind === "startingBalance" ? "bg-muted/50" : "row-strip",
        MONEY_TONE_TEXT[moneyToneOf(transaction)],
      )}
      data-transaction-direction={direction}
    >
      {Icon !== undefined && <Icon className="mx-auto size-5" />}
    </td>
  );
}
