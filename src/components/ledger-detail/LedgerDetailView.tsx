"use client";

import Link from "next/link";

import { LedgerTransactionListView } from "@/components/ledger-transactions";
import { EditLedgerDialog } from "@/components/ledgers";
import { SavingsGoalListView } from "@/components/savings-goals";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import { hasInvestmentSplit } from "@/lib/ledgers/investment-split";
import type { Ledger, UpdateLedgerInput } from "@/lib/types";

import { LEDGER_DETAIL_COPY } from "./copy";
import { LedgerNextSteps } from "./LedgerNextSteps";
import { LedgerSummaryCards } from "./LedgerSummaryCards";

export interface LedgerDetailViewProps {
  ledger: Ledger | undefined;
  transactions: BudgetLedgerTransaction[];
  savingsGoals: BudgetLedgerSavingsGoal[];
  /** The ledger, its transactions or its goals failed to load. */
  hasError?: boolean;
  /** The ledger, its transactions or its goals are still loading. */
  isLoading: boolean;
  onSaveLedger: (id: string, data: UpdateLedgerInput) => Promise<void>;
  onAddExpense: () => void;
  onAddDeposit: () => void;
  onAddGoal: () => void;
  onDeleteTransaction: (id: string) => void;
  onEditTransaction: (tx: BudgetLedgerTransaction) => void;
  onDeleteGoal: (id: string) => void;
  onEditGoal: (
    id: string,
    data: { name: string; targetAmount: number },
  ) => Promise<void>;
  onReorderGoal: (goalId: string, swapWithId: string) => Promise<void>;
}

export function LedgerDetailView({
  ledger,
  transactions,
  savingsGoals,
  hasError = false,
  isLoading,
  onSaveLedger,
  onAddExpense,
  onAddDeposit,
  onAddGoal,
  onDeleteTransaction,
  onEditTransaction,
  onDeleteGoal,
  onEditGoal,
  onReorderGoal,
}: LedgerDetailViewProps) {
  const showSplit = ledger !== undefined && hasInvestmentSplit(ledger);
  const isEmpty = transactions.length === 0 && savingsGoals.length === 0;
  // A ledger with a split keeps its usual layout even when it is empty.
  const showNextSteps =
    ledger !== undefined && isEmpty && !showSplit && !isLoading && !hasError;
  // After a failed load an empty list may just be missing, so leave it out
  // rather than say there is nothing in it.
  const showTransactions = !hasError || transactions.length > 0;
  const showGoals = !hasError || savingsGoals.length > 0;

  const capPart =
    ledger?.cashCap !== undefined
      ? `Cash cap ${currencyFormatter.format(ledger.cashCap)}`
      : LEDGER_DETAIL_COPY.headerNoCashCap;
  const goalsPart = LEDGER_DETAIL_COPY.headerGoals(savingsGoals.length);
  const summaryLine = showSplit
    ? LEDGER_DETAIL_COPY.headerSummary(capPart, goalsPart)
    : goalsPart;

  return (
    <div className="flex flex-col gap-6 px-4 py-8">
      {/* Breadcrumb */}
      <nav aria-label="breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/ledgers" className="hover:underline">
          {LEDGER_DETAIL_COPY.breadcrumbParent}
        </Link>
        {" / "}
        <span>{ledger?.name ?? ""}</span>
      </nav>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {ledger?.name ?? ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{summaryLine}</p>
        </div>
        <div className="flex items-center gap-2">
          {ledger !== undefined && (
            <EditLedgerDialog
              ledgerId={ledger.id}
              initialName={ledger.name}
              initialCashCap={ledger.cashCap}
              onSave={onSaveLedger}
            />
          )}
          <Button variant="outline" onClick={onAddExpense}>
            {LEDGER_DETAIL_COPY.addExpenseButton}
          </Button>
          <Button onClick={onAddDeposit}>
            {LEDGER_DETAIL_COPY.addDepositButton}
          </Button>
        </div>
      </div>

      <LedgerSummaryCards
        ledger={ledger}
        transactions={transactions}
        showSplit={showSplit}
      />

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {LEDGER_DETAIL_COPY.loadError}
        </p>
      )}

      {showNextSteps ? (
        <LedgerNextSteps
          onAddDeposit={onAddDeposit}
          onAddExpense={onAddExpense}
          onAddGoal={onAddGoal}
        />
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_360px]">
          {showTransactions && (
            <LedgerTransactionListView
              ledgerName={ledger?.name ?? ""}
              transactions={transactions}
              isLoading={isLoading}
              onAddExpense={onAddExpense}
              onAddDeposit={onAddDeposit}
              onDeleteTransaction={onDeleteTransaction}
              onEditTransaction={onEditTransaction}
            />
          )}

          {showGoals && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold tracking-tight">
                  {LEDGER_DETAIL_COPY.goalsSectionTitle}
                </h2>
                <Button variant="outline" size="sm" onClick={onAddGoal}>
                  {LEDGER_DETAIL_COPY.addGoalButton}
                </Button>
              </div>
              {isLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : (
                <SavingsGoalListView
                  goals={savingsGoals}
                  onDelete={onDeleteGoal}
                  onEdit={onEditGoal}
                  onReorder={onReorderGoal}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
