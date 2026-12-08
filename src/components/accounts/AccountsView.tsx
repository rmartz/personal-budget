"use client";

import { Button } from "@/components/ui/button";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { currencyFormatter } from "@/lib/formatters";
import { findMissingExpenseIds } from "@/lib/reconciliation/data-completeness";

import { ACCOUNTS_PAGE_COPY } from "./copy";
import { SetupSummaryRow } from "./SetupSummaryRow";

export interface AccountsViewProps {
  accounts: ReconciliationAccount[];
  /** This month's entered expense amounts, keyed by expense id. */
  expenseAmounts: Record<string, number | undefined>;
  expenses: ReconciliationExpense[];
  /** The accounts or expenses subscription failed. */
  hasError?: boolean;
  /** The accounts or expenses are still loading. */
  isLoading?: boolean;
  onAddAccount: () => void;
}

export function AccountsView({
  accounts,
  expenseAmounts,
  expenses,
  hasError = false,
  isLoading = false,
  onAddAccount,
}: AccountsViewProps) {
  const missingCount = findMissingExpenseIds(expenses, expenseAmounts).length;
  const isReady = !isLoading && !hasError;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          {ACCOUNTS_PAGE_COPY.title}
        </h1>
        <Button
          variant="ghost"
          size="sm"
          onClick={onAddAccount}
          aria-label={ACCOUNTS_PAGE_COPY.addAccountButton}
        >
          {ACCOUNTS_PAGE_COPY.headerAddButton}
        </Button>
      </div>

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {ACCOUNTS_PAGE_COPY.loadError}
        </p>
      )}

      {isLoading && !hasError && (
        <p className="text-sm text-muted-foreground">
          {ACCOUNTS_PAGE_COPY.loading}
        </p>
      )}

      {isReady && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground">
            {ACCOUNTS_PAGE_COPY.setupSectionHeading}
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SetupSummaryRow
              label={ACCOUNTS_PAGE_COPY.accountsLabel}
              count={accounts.length}
              sublabel={ACCOUNTS_PAGE_COPY.accountsSublabel}
            />
            <SetupSummaryRow
              label={ACCOUNTS_PAGE_COPY.recurringExpensesLabel}
              count={expenses.length}
              sublabel={ACCOUNTS_PAGE_COPY.recurringExpensesSublabel(
                missingCount,
              )}
            />
          </div>

          {accounts.length === 0 && (
            <div className="rounded-lg border border-border bg-muted/40 px-4 py-6 text-center">
              <p className="text-sm font-medium">
                {ACCOUNTS_PAGE_COPY.emptyStateHeading}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {ACCOUNTS_PAGE_COPY.emptyStateBody}
              </p>
              <Button variant="outline" className="mt-4" onClick={onAddAccount}>
                {ACCOUNTS_PAGE_COPY.addAccountButton}
              </Button>
            </div>
          )}

          {accounts.length > 0 && (
            <>
              <ul
                aria-label={ACCOUNTS_PAGE_COPY.accountsLabel}
                className="divide-y rounded-lg border"
              >
                {accounts.map((account) => (
                  <li
                    key={account.id}
                    className="flex justify-between px-4 py-3 text-sm"
                  >
                    <span className="font-medium">{account.name}</span>
                    <span className="text-muted-foreground">
                      {ACCOUNTS_PAGE_COPY.accountDetail(
                        ACCOUNTS_PAGE_COPY.tierLabels[account.tier],
                        account.targetFloat === undefined
                          ? undefined
                          : currencyFormatter.format(account.targetFloat),
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <Button
                variant="outline"
                className="w-full"
                onClick={onAddAccount}
              >
                {ACCOUNTS_PAGE_COPY.addAccountButton}
              </Button>
            </>
          )}

          {expenses.length > 0 && (
            <ul
              aria-label={ACCOUNTS_PAGE_COPY.recurringExpensesLabel}
              className="divide-y rounded-lg border"
            >
              {expenses.map((expense) => (
                <li
                  key={expense.id}
                  className="flex justify-between px-4 py-3 text-sm"
                >
                  <span className="font-medium">{expense.name}</span>
                  <span className="text-muted-foreground">
                    {currencyFormatter.format(expense.typicalAmount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
