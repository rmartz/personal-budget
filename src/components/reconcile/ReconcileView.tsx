"use client";

import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";
import { isReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-result";

import { ReconcileBalanceInputsView } from "./ReconcileBalanceInputsView";
import { ReconcileInvestmentInputsView } from "./ReconcileInvestmentInputsView";
import { ReconcileMissingInputsView } from "./ReconcileMissingInputsView";
import { ReconcileResultsView } from "./ReconcileResultsView";
import { RECONCILE_VIEW_COPY } from "./ReconcileView.copy";

export interface ReconcileViewProps {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  alreadyInvested: number | undefined;
  expenseAmounts: Record<string, number | undefined>;
  expenses: ReconciliationExpense[];
  /** Loading any of the data failed. */
  hasError?: boolean;
  holdingBalances: Record<string, number | undefined>;
  holdings: InvestmentAccount[];
  /** Accounts, expenses, ledgers or posture are still loading. */
  isLoading?: boolean;
  /** `YYYY-MM` */
  month: string;
  onAccountBalanceChange: (
    accountId: string,
    balance: number | undefined,
  ) => void;
  onAlreadyInvestedChange: (amount: number | undefined) => void;
  onExpenseAmountChange: (
    expenseId: string,
    amount: number | undefined,
  ) => void;
  onHoldingBalanceChange: (
    holdingId: string,
    balance: number | undefined,
  ) => void;
  onMonthChange: (month: string) => void;
  onNewExpense?: () => void;
  outcome: ReconciliationOutcome;
  posture: Posture;
}

export function ReconcileView({
  accountBalances,
  accounts,
  alreadyInvested,
  expenseAmounts,
  expenses,
  hasError = false,
  holdingBalances,
  holdings,
  isLoading = false,
  month,
  onAccountBalanceChange,
  onAlreadyInvestedChange,
  onExpenseAmountChange,
  onHoldingBalanceChange,
  onMonthChange,
  onNewExpense,
  outcome,
  posture,
}: ReconcileViewProps) {
  const instanceId = useId();
  const monthInputId = `${instanceId}-month`;
  const cashAccounts = accounts.filter((a) => CASH_TIERS.has(a.tier));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            {RECONCILE_VIEW_COPY.pageHeading}
          </h1>
          <p className="text-sm text-muted-foreground">
            {RECONCILE_VIEW_COPY.tagline}
          </p>
        </div>
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor={monthInputId}>
              {RECONCILE_VIEW_COPY.monthLabel}
            </Label>
            <Input
              id={monthInputId}
              type="month"
              required
              value={month}
              onChange={(e) => {
                if (isReconciliationMonth(e.target.value)) {
                  onMonthChange(e.target.value);
                }
              }}
            />
          </div>
          {onNewExpense !== undefined && (
            <Button type="button" variant="outline" onClick={onNewExpense}>
              {RECONCILE_VIEW_COPY.actionNewExpense}
            </Button>
          )}
        </div>
      </div>

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {RECONCILE_VIEW_COPY.loadError}
        </p>
      )}

      {isLoading && !hasError && (
        <p className="text-sm text-muted-foreground">
          {RECONCILE_VIEW_COPY.loading}
        </p>
      )}

      {!isLoading && !hasError && (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <section className="space-y-6">
            <h2 className="text-lg font-semibold">
              {RECONCILE_VIEW_COPY.inputsHeading}
            </h2>
            <ReconcileBalanceInputsView
              accountBalances={accountBalances}
              accounts={cashAccounts}
              expenseAmounts={expenseAmounts}
              expenses={expenses}
              onAccountBalanceChange={onAccountBalanceChange}
              onExpenseAmountChange={onExpenseAmountChange}
            />
            <ReconcileInvestmentInputsView
              alreadyInvested={alreadyInvested}
              holdingBalances={holdingBalances}
              holdings={holdings}
              onAlreadyInvestedChange={onAlreadyInvestedChange}
              onHoldingBalanceChange={onHoldingBalanceChange}
            />
          </section>

          {outcome.result === undefined ? (
            <ReconcileMissingInputsView
              accounts={cashAccounts}
              completeness={outcome.completeness}
              expenses={expenses}
              holdings={holdings}
              missingHoldingIds={outcome.missingHoldingIds}
            />
          ) : (
            <ReconcileResultsView
              holdings={holdings}
              posture={posture}
              result={outcome.result}
            />
          )}
        </div>
      )}
    </div>
  );
}
