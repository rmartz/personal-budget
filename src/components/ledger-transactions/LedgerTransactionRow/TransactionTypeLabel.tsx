"use client";

import { Flag } from "lucide-react";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow/LedgerTransactionRow";
import {
  BudgetLedgerTransactionType,
  investedChangeOf,
  isInvestmentMove,
} from "@/lib/firebase/schema/budget-ledger-transactions";

export interface TransactionTypeLabelProps {
  transaction: LedgerTransactionRowData;
}

/** What kind of transaction it is: its Type cell, or the narrow row's line under the description. */
export function TransactionTypeLabel({
  transaction: tx,
}: TransactionTypeLabelProps) {
  return tx.kind === "startingBalance" ? (
    <span className="inline-flex items-center gap-1">
      <Flag aria-hidden="true" className="size-3.5 shrink-0" />
      {LEDGER_TRANSACTION_LIST_COPY.typeStartingBalance}
    </span>
  ) : isInvestmentMove(tx) ? (
    investedChangeOf(tx) < 0 ? (
      LEDGER_TRANSACTION_LIST_COPY.typeMoveToCash
    ) : (
      LEDGER_TRANSACTION_LIST_COPY.typeMoveToInvestments
    )
  ) : tx.type === BudgetLedgerTransactionType.Deposit ? (
    LEDGER_TRANSACTION_LIST_COPY.typeDeposit
  ) : (
    LEDGER_TRANSACTION_LIST_COPY.typeExpense
  );
}
