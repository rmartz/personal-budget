"use client";

import { useRef } from "react";

import { PageContainer } from "@/components/app-shell/PageContainer";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import {
  ledgerBudgetsList,
  type LedgerDetailBills,
} from "@/components/ledger-detail/ledger-budgets-list";
import type { LedgerTab } from "@/components/ledger-detail/ledger-tab";
import { LedgerGoalsSummary } from "@/components/ledger-detail/LedgerGoalsSummary";
import { LedgerNextSteps } from "@/components/ledger-detail/LedgerNextSteps";
import { LedgerSummaryCards } from "@/components/ledger-detail/LedgerSummaryCards";
import type { LoadState } from "@/components/ledger-detail/load-state";
import { StartingBalancePrompt } from "@/components/ledger-detail/StartingBalancePrompt";
import { unusedRecordIds } from "@/components/ledger-detail/unused-record-ids";
import { LedgerTransactionListView } from "@/components/ledger-transactions";
import { EditLedgerDialog } from "@/components/ledgers";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type FundedBudget,
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { formatCurrency } from "@/lib/formatters";
import { closingPurchaseOf } from "@/lib/goal-reopen";
import type { GoalEtas } from "@/lib/ledger-goal-etas";
import { cashCapHistory } from "@/lib/ledgers/cash-cap-history";
import { hasInvestmentSplit } from "@/lib/ledgers/investment-split";
import { postedTransactions } from "@/lib/ledgers/scheduled";
import type { StartingParts } from "@/lib/ledgers/starting-balance";
import type { ClosedGoalPurchaseDelete } from "@/lib/transaction-delete";
import type { Ledger, UpdateLedgerInput } from "@/lib/types";
import type { BudgetInput } from "@/services/budgets";

export interface LedgerDetailViewProps {
  /** The ledger, with its balance from its posted transactions only. */
  ledger: Ledger | undefined;
  /** Every transaction of the ledger, scheduled ones too. */
  transactions: BudgetLedgerTransaction[];
  /**
   * The last day whose transactions have posted, the browser's today
   * (`usePostedThroughDay`): later ones are listed as Scheduled and left out
   * of this month's figures and budgets' spending (#1157).
   */
  postedThrough: CalendarDay;
  /** What the scheduled transactions change the total by, signed; undefined when none is scheduled or they net to zero (#1177). */
  scheduledChange?: number;
  /** Every goal of the ledger: the open ones are listed, and closed ones still name their purchases. */
  savingsGoals: FundedGoal[];
  /** Each open goal's expected funding date (`ledgerGoalEtas`, #1067). */
  goalEtas?: GoalEtas;
  /** Every budget of the ledger: the open ones are listed, and all name their spending. */
  budgets: FundedBudget[];
  /** The ledger's budgets, deleted ones too, which their spending names. */
  budgetIds?: ReadonlySet<string>;
  /** The money the ledger has free (`availableLedgerMoney`); undefined when it can't be known. */
  available?: number;
  /** The latest day a goal moved out of the ledger (`latestMoveOut`), if any. */
  movedOutThrough?: CalendarDay;
  ledgerState: LoadState;
  transactionsState: LoadState;
  goalsState: LoadState;
  onSaveLedger: (id: string, data: UpdateLedgerInput) => Promise<void>;
  /** Loads a ledger's starting balance parts for Edit ledger (#849). */
  onLoadStarting?: (
    ledger: Pick<Ledger, "createdOn" | "id">,
  ) => Promise<StartingParts | undefined>;
  onAddExpense: () => void;
  onAddDeposit: () => void;
  /** Opens the move between cash and investments (#1137); without it, no button. */
  onMoveMoney?: () => void;
  onAddBudget: () => void;
  onAddGoal: () => void;
  onDeleteTransaction: (
    id: string,
    closedGoal?: ClosedGoalPurchaseDelete,
  ) => void;
  onEditTransaction: (tx: BudgetLedgerTransaction) => void;
  /** How far below zero deleting a transaction takes the cash (#1264). */
  deleteBelowZero?: (id: string) => number;
  onDeleteGoal: (id: string) => void;
  onEditGoal: (
    id: string,
    data: { name: string; openingAmount?: number; targetAmount: number },
  ) => Promise<void>;
  /** Loads a goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  onReorderGoal: (goalId: string, order: readonly string[]) => Promise<void>;
  onEditBudget: (id: string, data: BudgetInput) => Promise<void>;
  /** The tab the URL names, Budgets & Goals or Bills (#1346), if any. */
  tab?: LedgerTab;
  /** Called with the tab the user picks; the page puts it in the URL. */
  onTabChange?: (tab: LedgerTab) => void;
  /** Adding and editing its Bills (#1291); without it, no Add bill. */
  bills?: LedgerDetailBills;
}

export function LedgerDetailView({
  ledger,
  transactions,
  postedThrough,
  scheduledChange,
  savingsGoals,
  goalEtas,
  budgets,
  budgetIds,
  available,
  movedOutThrough,
  ledgerState,
  transactionsState,
  goalsState,
  onSaveLedger,
  onLoadStarting,
  onAddExpense,
  onAddDeposit,
  onMoveMoney,
  onAddBudget,
  onAddGoal,
  onDeleteTransaction,
  onEditTransaction,
  deleteBelowZero,
  onDeleteGoal,
  onEditGoal,
  onLoadAlreadySaved,
  onReorderGoal,
  onEditBudget,
  tab,
  onTabChange,
  bills,
}: LedgerDetailViewProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // A dialog returns focus to whatever had it when it opened. Saving a next step
  // removes the next steps, so start from the heading, which stays.
  const focusHeading = () => {
    headingRef.current?.focus({ preventScroll: true });
  };

  const posted = postedTransactions(transactions, postedThrough);
  const openGoals = savingsGoals.filter(isGoalOpen);
  const openBudgets = budgets.filter(isGoalOpen);
  // Only once every transaction and record was read (`available`).
  const unusedBudgetIds =
    transactionsState === "ready" && available !== undefined
      ? unusedRecordIds(
          [...openBudgets, ...openGoals],
          transactions,
          movedOutThrough,
        )
      : new Set<string>();
  const showSplit = ledger !== undefined && hasInvestmentSplit(ledger);
  const capHistory =
    ledger === undefined ? undefined : cashCapHistory(ledger, transactions);
  const states = [ledgerState, transactionsState, goalsState];
  const hasError = states.includes("error");
  const isEmpty =
    transactions.length === 0 &&
    openGoals.length === 0 &&
    openBudgets.length === 0;
  // A cash cap or an investment split doesn't count as content: a ledger with
  // nothing in it still gets the next steps.
  const showNextSteps =
    ledger !== undefined &&
    isEmpty &&
    states.every((state) => state === "ready");
  // The reads finish in any order. Until the last one does, a list that loaded
  // empty may still give way to the next steps, so don't call it empty yet.
  const mayShowNextSteps = isEmpty && !hasError && states.includes("loading");
  // After a failed load an empty list may just be missing, so leave it out
  // rather than say there is nothing in it.
  const showTransactions =
    transactionsState !== "error" || transactions.length > 0;
  const showGoals =
    goalsState !== "error" || openGoals.length + openBudgets.length > 0;

  const capPart =
    ledger?.cashCap !== undefined
      ? LEDGER_DETAIL_COPY.headerCashCap(formatCurrency(ledger.cashCap))
      : LEDGER_DETAIL_COPY.headerNoCashCap;
  const goalsPart = LEDGER_DETAIL_COPY.headerGoals(openGoals.length);
  const summaryLine = showSplit
    ? LEDGER_DETAIL_COPY.headerSummary(capPart, goalsPart)
    : goalsPart;
  const isSummaryLoading =
    ledgerState === "loading" || goalsState === "loading";

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageBreadcrumb
        ancestors={[
          { href: "/ledgers", label: LEDGER_DETAIL_COPY.breadcrumbParent },
        ]}
        current={ledger?.name}
      />

      {/* Header: at phone width the actions wrap below the title. */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight wrap-anywhere outline-none"
          >
            {ledger?.name ?? ""}
          </h1>
          <p className="text-sm text-muted-foreground">
            {LEDGER_DETAIL_COPY.tagline}
          </p>
          {isSummaryLoading ? (
            <Skeleton className="mt-1 h-5 w-40" />
          ) : (
            ledgerState === "ready" &&
            showGoals && (
              <p className="mt-1 text-sm text-muted-foreground">
                {summaryLine}
              </p>
            )
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ledger !== undefined && (
            <EditLedgerDialog
              ledgerId={ledger.id}
              initialName={ledger.name}
              initialCashCap={ledger.cashCap}
              loadStarting={onLoadStarting && (() => onLoadStarting(ledger))}
              onSave={onSaveLedger}
            />
          )}
          {/* The next steps offer these same actions. */}
          {!showNextSteps && (
            <>
              {onMoveMoney !== undefined && (
                <Button variant="outline" onClick={onMoveMoney}>
                  {LEDGER_DETAIL_COPY.moveMoneyButton}
                </Button>
              )}
              {/* Spending is the everyday action, so it is the primary one,
                  as in Transaction History. The pair wraps as one, so a
                  phone never leaves the primary on a line of its own
                  (#1208). */}
              <div
                className="flex items-center gap-2"
                data-testid="ledger-header-add-actions"
              >
                <Button variant="outline" onClick={onAddDeposit}>
                  {LEDGER_DETAIL_COPY.addDepositButton}
                </Button>
                <Button onClick={onAddExpense}>
                  {LEDGER_DETAIL_COPY.addExpenseButton}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {ledger !== undefined && onLoadStarting !== undefined && (
        <StartingBalancePrompt
          ledger={ledger}
          isEmpty={transactionsState === "ready" && transactions.length === 0}
          onLoadStarting={onLoadStarting}
          onSaveLedger={onSaveLedger}
        />
      )}

      {ledgerState !== "error" && showTransactions && (
        <LedgerSummaryCards
          ledger={ledger}
          transactions={posted}
          available={available}
          scheduledChange={scheduledChange}
          isLoading={
            ledgerState === "loading" || transactionsState === "loading"
          }
          showSplit={showSplit}
        />
      )}

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {LEDGER_DETAIL_COPY.loadError}
        </p>
      )}

      {showNextSteps ? (
        <LedgerNextSteps
          onAddBill={
            bills === undefined
              ? undefined
              : () => {
                  focusHeading();
                  bills.onAdd();
                }
          }
          onAddBudget={() => {
            focusHeading();
            onAddBudget();
          }}
          onAddDeposit={() => {
            focusHeading();
            onAddDeposit();
          }}
          onAddExpense={() => {
            focusHeading();
            onAddExpense();
          }}
          onAddGoal={() => {
            focusHeading();
            onAddGoal();
          }}
        />
      ) : (
        // The goals come first, so the ledger's priorities show before its
        // history (#869). Both take the full width.
        <div className="flex flex-col gap-8">
          <LedgerGoalsSummary
            hideList={!showGoals}
            ledger={
              ledger === undefined
                ? undefined
                : { cashCap: ledger.cashCap, name: ledger.name }
            }
            isLoading={goalsState === "loading" || mayShowNextSteps}
            openGoals={openGoals}
            goalEtas={goalEtas}
            budgets={ledgerBudgetsList({
              openBudgets,
              ledger,
              transactions,
              postedThrough,
              isFundingKnown: available !== undefined,
              unused: unusedBudgetIds,
              onEdit: onEditBudget,
              bills,
            })}
            onAddBill={bills?.onAdd}
            onAddBudget={onAddBudget}
            onAddGoal={onAddGoal}
            onDeleteGoal={onDeleteGoal}
            onEditGoal={onEditGoal}
            onLoadAlreadySaved={onLoadAlreadySaved}
            onReorderGoal={onReorderGoal}
            tab={tab}
            onTabChange={onTabChange}
          />

          {showTransactions && (
            <LedgerTransactionListView
              goalNames={
                goalsState === "ready"
                  ? Object.fromEntries(
                      [...savingsGoals, ...budgets].map((goal) => [
                        goal.id,
                        goal.name,
                      ]),
                    )
                  : undefined
              }
              budgetIds={budgetIds}
              closedGoals={Object.fromEntries(
                savingsGoals
                  .filter((goal) => !isGoalOpen(goal))
                  .map((goal) => [
                    goal.id,
                    {
                      closingTransactionId:
                        closingPurchaseOf(goal)?.transactionId,
                    },
                  ]),
              )}
              cashCapChanges={capHistory?.changes}
              openingCashCap={capHistory?.opening}
              ledgerName={ledger?.name ?? ""}
              postedThrough={postedThrough}
              transactions={transactions}
              isLoading={transactionsState === "loading" || mayShowNextSteps}
              onAddExpense={onAddExpense}
              onAddDeposit={onAddDeposit}
              onDeleteTransaction={onDeleteTransaction}
              onEditTransaction={onEditTransaction}
              deleteBelowZero={deleteBelowZero}
            />
          )}
        </div>
      )}
    </PageContainer>
  );
}
