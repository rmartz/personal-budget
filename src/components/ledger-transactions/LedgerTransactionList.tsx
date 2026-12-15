"use client";

import { Pencil, Target, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { currencyFormatter, dateFormatter } from "@/lib/formatters";
import type { TransactionGoalLink } from "@/lib/goal-purchase-links";
import { cn } from "@/lib/utils";

import { LEDGER_TRANSACTION_LIST_COPY } from "./copy";
import { DeleteTransactionDialog } from "./DeleteTransactionDialog";
import { computeRunningBalances } from "./running-balances";

export interface LedgerTransactionListViewProps {
  /** The goal each expense recorded as a goal purchase belongs to. */
  goalLinks?: Partial<Record<string, TransactionGoalLink>>;
  ledgerName: string;
  transactions: BudgetLedgerTransaction[];
  isLoading: boolean;
  onAddExpense: () => void;
  onAddDeposit?: () => void;
  onDeleteTransaction: (id: string) => void;
  onEditTransaction?: (transaction: BudgetLedgerTransaction) => void;
}

export function LedgerTransactionListView({
  goalLinks = {},
  ledgerName,
  transactions,
  isLoading,
  onAddExpense,
  onAddDeposit,
  onDeleteTransaction,
  onEditTransaction,
}: LedgerTransactionListViewProps) {
  const [pendingDeleteId, setPendingDeleteId] = useState<string | undefined>(
    undefined,
  );

  const rows = computeRunningBalances(transactions).map((tx) => ({
    ...tx,
    goalLink: goalLinks[tx.id],
  }));

  function handleDeleteClick(id: string) {
    setPendingDeleteId(id);
  }

  function handleDeleteConfirm() {
    if (pendingDeleteId !== undefined) {
      onDeleteTransaction(pendingDeleteId);
    }
    setPendingDeleteId(undefined);
  }

  function handleDialogOpenChange(open: boolean) {
    if (!open) {
      setPendingDeleteId(undefined);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {ledgerName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {LEDGER_TRANSACTION_LIST_COPY.title}
          </p>
        </div>
        <div className="flex gap-2">
          {onAddDeposit !== undefined && (
            <Button variant="outline" onClick={onAddDeposit}>
              {LEDGER_TRANSACTION_LIST_COPY.addDepositButton}
            </Button>
          )}
          <Button onClick={onAddExpense}>
            {LEDGER_TRANSACTION_LIST_COPY.addExpenseButton}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Card>
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      ) : transactions.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {LEDGER_TRANSACTION_LIST_COPY.emptyStateMessage}
        </p>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">
                  {LEDGER_TRANSACTION_LIST_COPY.columnDate}
                </th>
                <th className="px-4 py-3">
                  {LEDGER_TRANSACTION_LIST_COPY.columnType}
                </th>
                <th className="px-4 py-3">
                  {LEDGER_TRANSACTION_LIST_COPY.columnDescription}
                </th>
                <th className="px-4 py-3 text-right">
                  {LEDGER_TRANSACTION_LIST_COPY.columnAmount}
                </th>
                <th className="px-4 py-3 text-right">
                  {LEDGER_TRANSACTION_LIST_COPY.columnBalance}
                </th>
                <th className="px-4 py-3">
                  <span className="sr-only">
                    {LEDGER_TRANSACTION_LIST_COPY.columnActions}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tx) => (
                <tr key={tx.id} className="border-b last:border-b-0">
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {dateFormatter.format(tx.date)}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {tx.type === BudgetLedgerTransactionType.Deposit
                      ? LEDGER_TRANSACTION_LIST_COPY.typeDeposit
                      : LEDGER_TRANSACTION_LIST_COPY.typeExpense}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {tx.description}
                    {tx.goalLink !== undefined && (
                      <Link
                        href={`/goals/${tx.goalLink.goalId}/purchase`}
                        className="mt-0.5 flex w-fit items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:underline"
                      >
                        <Target aria-hidden="true" className="size-3" />
                        {LEDGER_TRANSACTION_LIST_COPY.goalLinkLabel(
                          tx.goalLink.goalName,
                        )}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm">
                    {tx.type === BudgetLedgerTransactionType.Expense && "−"}
                    {currencyFormatter.format(tx.amount)}
                  </td>
                  <td
                    className={cn(
                      "px-4 py-3 text-right font-mono text-sm",
                      tx.runningBalance < 0 && "text-destructive",
                    )}
                  >
                    {currencyFormatter.format(tx.runningBalance)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {onEditTransaction !== undefined && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${LEDGER_TRANSACTION_LIST_COPY.editButtonLabel}: ${tx.description}`}
                          onClick={() => {
                            onEditTransaction(tx);
                          }}
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${LEDGER_TRANSACTION_LIST_COPY.deleteButtonLabel}: ${tx.description}`}
                        onClick={() => {
                          handleDeleteClick(tx.id);
                        }}
                      >
                        <Trash2
                          aria-hidden="true"
                          className="size-4 text-destructive"
                        />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <DeleteTransactionDialog
        goalName={
          pendingDeleteId === undefined
            ? undefined
            : goalLinks[pendingDeleteId]?.goalName
        }
        open={pendingDeleteId !== undefined}
        onConfirm={handleDeleteConfirm}
        onOpenChange={handleDialogOpenChange}
      />
    </div>
  );
}
