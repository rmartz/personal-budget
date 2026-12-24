"use client";

import Link from "next/link";

import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { ExpenseSummary } from "@/components/expenses/ExpenseSummary";
import { EXPENSES_VIEW_COPY } from "@/components/expenses/ExpensesView/ExpensesView.copy";
import { RowChevron } from "@/components/row-chevron/RowChevron";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  SwipeReveal,
  useSwipeOpenRow,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";

export interface ExpensesViewProps {
  /** Undefined until the accounts load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  expenses: ReconciliationExpense[];
  /** The expenses failed to load. */
  hasError?: boolean;
  /** The expenses are still loading. */
  isLoading?: boolean;
  onAddExpense: () => void;
  onDeleteExpense: (expense: ReconciliationExpense) => void;
  onEditExpense: (expense: ReconciliationExpense) => void;
}

export function ExpensesView({
  accounts,
  cards,
  expenses,
  hasError = false,
  isLoading = false,
  onAddExpense,
  onDeleteExpense,
  onEditExpense,
}: ExpensesViewProps) {
  const isReady = !isLoading && !hasError;
  const swipeRow = useSwipeOpenRow();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <PageBreadcrumb current={EXPENSES_VIEW_COPY.breadcrumb} />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          {EXPENSES_VIEW_COPY.title}
        </h1>
        <Button type="button" onClick={onAddExpense}>
          {EXPENSES_VIEW_COPY.addExpenseButton}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        {EXPENSES_VIEW_COPY.tagline}
      </p>

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {EXPENSES_VIEW_COPY.loadError}
        </p>
      )}

      {isLoading && !hasError && (
        <p className="text-sm text-muted-foreground">
          {EXPENSES_VIEW_COPY.loading}
        </p>
      )}

      {isReady && expenses.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {EXPENSES_VIEW_COPY.emptyState}
        </p>
      )}

      {isReady && expenses.length > 0 && (
        <Card className="overflow-hidden">
          <ul aria-label={EXPENSES_VIEW_COPY.title} className="divide-y">
            {expenses.map((expense) => (
              // The name link stretches over the swipe's sliding row, so a
              // tap anywhere opens the expense, and the chevron shows that it
              // does. On touch screens a left swipe reveals Edit and Delete
              // in place of their buttons.
              <li key={expense.id}>
                <SwipeReveal
                  actions={editDeleteActions({
                    onDelete: () => {
                      onDeleteExpense(expense);
                    },
                    onEdit: () => {
                      onEditExpense(expense);
                    },
                  })}
                  {...swipeRow(expense.id)}
                >
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm hover:bg-muted/50">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        href={`/expenses/${expense.id}`}
                        className="font-medium wrap-anywhere after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                      >
                        {expense.name}
                      </Link>
                      <ExpenseSummary
                        accounts={accounts}
                        cards={cards}
                        expense={expense}
                      />
                    </div>
                    {/* Above the name link, which stretches over the whole
                        row. Touch screens swipe instead, and keep the buttons
                        only for the keyboard and screen readers. */}
                    <div className="relative z-10 ml-auto flex shrink-0 gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={HIDDEN_ON_TOUCH_SCREENS}
                        aria-label={EXPENSES_VIEW_COPY.editAriaLabel(
                          expense.name,
                        )}
                        onClick={() => {
                          onEditExpense(expense);
                        }}
                      >
                        {EXPENSES_VIEW_COPY.editButton}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={HIDDEN_ON_TOUCH_SCREENS}
                        aria-label={EXPENSES_VIEW_COPY.deleteAriaLabel(
                          expense.name,
                        )}
                        onClick={() => {
                          onDeleteExpense(expense);
                        }}
                      >
                        {EXPENSES_VIEW_COPY.deleteButton}
                      </Button>
                    </div>
                    <RowChevron />
                  </div>
                </SwipeReveal>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
