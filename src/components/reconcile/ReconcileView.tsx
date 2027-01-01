"use client";

import { useId } from "react";

import { PageContainer } from "@/components/app-shell/PageContainer";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { ReconcileBalanceInputsView } from "@/components/reconcile/ReconcileBalanceInputsView";
import {
  ReconcileBillsView,
  type ReconcileBillsViewProps,
} from "@/components/reconcile/ReconcileBillsView";
import { ReconcileCardInputsView } from "@/components/reconcile/ReconcileCardInputsView";
import { ReconcileClosedMonthView } from "@/components/reconcile/ReconcileClosedMonthView";
import { ReconcileInvestmentInputsView } from "@/components/reconcile/ReconcileInvestmentInputsView";
import { ReconcileMonthPickerView } from "@/components/reconcile/ReconcileMonthPickerView";
import { ReconcileOutcomeView } from "@/components/reconcile/ReconcileOutcomeView";
import {
  ReconcileSaveStatusView,
  type ReconcileSaveStatusViewProps,
} from "@/components/reconcile/ReconcileSaveStatusView";
import { RECONCILE_VIEW_COPY } from "@/components/reconcile/ReconcileView.copy";
import { Button } from "@/components/ui/button";
import type { CalendarDay } from "@/lib/dates";
import type { ClosedMonth } from "@/lib/firebase/schema/closed-months";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import type { HoldingEstimate } from "@/lib/investment-trades/holding-estimate";
import type { CardPayment } from "@/lib/reconciliation/card-payments";
import type { CardReserve } from "@/lib/reconciliation/card-reserves";
import { heldForCards } from "@/lib/reconciliation/held-for-cards";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import type { InputFieldKey } from "@/lib/reconciliation/input-fields";
import {
  heldByAccount,
  markedPaidByAccount,
  nearbyHeldById,
  sumByAccount,
} from "@/lib/reconciliation/month-bills";
import type { PastMonthValues } from "@/lib/reconciliation/past-month-values";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";

export interface ReconcileViewProps {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  /** The day each cash balance was entered, by account id (#1352). */
  balanceDays: Record<string, CalendarDay>;
  /** The Bill payments the month counts, and their edits (#1291). */
  bills: Omit<
    ReconcileBillsViewProps,
    "fieldSaves" | "nearbyHeld" | "onRetrySave"
  >;
  cardBalances: Record<string, CardBalances | undefined>;
  /** Each card's statement on the account paying it (`cardPayments`). */
  cardPayments: CardPayment[];
  /** Each card's pending charges on the account holding them (`cardReserves`). */
  cardReserves: CardReserve[];
  cards: CreditCard[];
  /** The month as it closed, shown read-only in place of the inputs. */
  closedMonth?: ClosedMonth;
  /** How each input's latest edit is saving, by field key. */
  fieldSaves: Record<InputFieldKey, FieldSave>;
  /** Loading any of the data failed. */
  hasError?: boolean;
  hasNoLedgers?: boolean;
  /** A holding couldn't be read, so there is no recommendation. */
  hasUnreadableHolding: boolean;
  holdingBalances: Record<string, number | undefined>;
  /** What each holding is estimated at, where it has a value to start from. */
  holdingEstimates?: Record<string, HoldingEstimate>;
  holdings: InvestmentAccount[];
  /** Accounts, cards, ledgers and their Bills, posture or the month's inputs are still loading. */
  isLoading?: boolean;
  /**
   * The month has ended or closed, so it is read-only: as it closed, or with
   * nothing entered if `closedMonth` is absent.
   */
  isMonthOver?: boolean;
  /** The month is over, but its snapshot can't be shown: unreadable, or the server didn't close it. */
  isUnshowable?: boolean;
  /** `YYYY-MM`: the furthest month ahead the month picker can reach. */
  latestMonth: string;
  /** `YYYY-MM` */
  month: string;
  onAccountBalanceChange: (
    accountId: string,
    balance: number | undefined,
  ) => void;
  /** Enters an account's balance again as it is, as today's. */
  onAccountBalanceReenter: (accountId: string) => void;
  onCardBalancesChange: (cardId: string, balances: CardBalances) => void;
  onHoldingBalanceChange: (
    holdingId: string,
    balance: number | undefined,
  ) => void;
  /** Focus left the inputs, so the edits made in them can be saved now. */
  onInputsBlur?: () => void;
  onMonthChange: (month: string) => void;
  /** Absent while there is no Ledger to add a Bill to. */
  onNewBill?: () => void;
  /** Resends the month's failed edits, from a field's failed mark. */
  onRetrySave: () => void;
  outcome: ReconciliationOutcome;
  /** Last month's values, hinted beside this month's inputs. */
  pastMonth?: PastMonthValues;
  posture: Posture;
  refreshFailed?: boolean;
  /** How the month's inputs are saving. */
  saveStatus: ReconcileSaveStatusViewProps;
  /** The browser's today. */
  today: CalendarDay;
}

export function ReconcileView({
  accountBalances,
  accounts,
  balanceDays,
  bills,
  cardBalances,
  cardPayments,
  cardReserves,
  cards,
  closedMonth,
  fieldSaves,
  hasError = false,
  hasNoLedgers = false,
  hasUnreadableHolding,
  holdingBalances,
  holdingEstimates,
  holdings,
  isLoading = false,
  isMonthOver = false,
  isUnshowable = false,
  latestMonth,
  month,
  onAccountBalanceChange,
  onAccountBalanceReenter,
  onCardBalancesChange,
  onHoldingBalanceChange,
  onInputsBlur,
  onMonthChange,
  onNewBill,
  onRetrySave,
  outcome,
  pastMonth,
  posture,
  refreshFailed = false,
  saveStatus,
  today,
}: ReconcileViewProps) {
  const inputsHeadingId = useId();
  const { nearbyBills = [] } = bills;
  const nearbyHeld = nearbyHeldById(outcome.result?.nearbyBills);
  const missingCount =
    isLoading ||
    hasError ||
    isMonthOver ||
    outcome.result !== undefined ||
    // Entering balances alone won't give a plan here; the panel says why.
    hasUnreadableHolding ||
    outcome.holdingsNeeded
      ? 0
      : outcome.completeness.missingAccountIds.length +
        outcome.missingCardIds.length +
        outcome.missingHoldingIds.length;

  return (
    <PageContainer className="space-y-8">
      <div className="space-y-6">
        <PageBreadcrumb current={RECONCILE_VIEW_COPY.pageHeading} />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              {RECONCILE_VIEW_COPY.pageHeading}
            </h1>
            <p className="text-sm text-muted-foreground">
              {RECONCILE_VIEW_COPY.tagline}
            </p>
            {missingCount > 0 && (
              <p className="mt-2 text-sm font-medium">
                {RECONCILE_VIEW_COPY.missingBalances({ count: missingCount })}
              </p>
            )}
          </div>
          <div className="flex items-end gap-2">
            <ReconcileMonthPickerView
              latestMonth={latestMonth}
              month={month}
              onMonthChange={onMonthChange}
            />
            {/* Hidden, not removed, on a month that is over, so the month
              arrows stay in place while stepping through months. */}
            {onNewBill !== undefined && (
              <Button
                type="button"
                variant="outline"
                aria-hidden={isMonthOver}
                className={isMonthOver ? "invisible" : undefined}
                disabled={isMonthOver}
                tabIndex={isMonthOver ? -1 : undefined}
                onClick={onNewBill}
              >
                {RECONCILE_VIEW_COPY.actionAddBill}
              </Button>
            )}
          </div>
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

      {!isLoading && !hasError && isMonthOver && (
        <ReconcileClosedMonthView
          closed={closedMonth}
          isUnshowable={isUnshowable}
          month={month}
        />
      )}

      {!isLoading && !hasError && !isMonthOver && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <section className="space-y-6">
            <div>
              <h2 id={inputsHeadingId} className="text-lg font-semibold">
                {RECONCILE_VIEW_COPY.inputsHeading}
              </h2>
              <ReconcileSaveStatusView {...saveStatus} />
            </div>
            <fieldset
              aria-labelledby={inputsHeadingId}
              className="min-w-0 space-y-6"
              onBlur={onInputsBlur}
            >
              <ReconcileBalanceInputsView
                accountBalances={accountBalances}
                accounts={accounts}
                fieldSaves={fieldSaves}
                enteredOn={balanceDays}
                markedPaidBills={markedPaidByAccount([
                  ...bills.bills,
                  ...nearbyBills,
                ])}
                onAccountBalanceReenter={onAccountBalanceReenter}
                today={today}
                onRetrySave={onRetrySave}
                onAccountBalanceChange={onAccountBalanceChange}
              />
              {bills.bills.length + nearbyBills.length > 0 && (
                <ReconcileBillsView
                  {...bills}
                  nearbyHeld={nearbyHeld}
                  fieldSaves={fieldSaves}
                  onRetrySave={onRetrySave}
                />
              )}
              {cards.length > 0 && (
                <ReconcileCardInputsView
                  cardPayments={cardPayments}
                  cardBalances={cardBalances}
                  cards={cards}
                  fieldSaves={fieldSaves}
                  onRetrySave={onRetrySave}
                  onCardBalancesChange={onCardBalancesChange}
                  pastStatementBalances={pastMonth?.statementBalances}
                />
              )}
              <ReconcileInvestmentInputsView
                fieldSaves={fieldSaves}
                onRetrySave={onRetrySave}
                hasUnreadableHolding={hasUnreadableHolding}
                holdingBalances={holdingBalances}
                holdingEstimates={holdingEstimates}
                holdings={holdings}
                onHoldingBalanceChange={onHoldingBalanceChange}
              />
            </fieldset>
          </section>

          <ReconcileOutcomeView
            accountBalances={accountBalances}
            accounts={accounts}
            billTotals={heldByAccount(bills.bills, nearbyBills, nearbyHeld)}
            cardTotals={sumByAccount(cardPayments)}
            cards={cards}
            forCards={heldForCards(cards, cardBalances)}
            hasNoLedgers={hasNoLedgers}
            hasUnreadableHolding={hasUnreadableHolding}
            holdings={holdings}
            outcome={outcome}
            posture={posture}
            refreshFailed={refreshFailed}
            reserveTotals={sumByAccount(cardReserves)}
          />
        </div>
      )}
    </PageContainer>
  );
}
