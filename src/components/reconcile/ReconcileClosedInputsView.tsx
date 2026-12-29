"use client";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_CLOSED_INPUTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileClosedInputsView.copy";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type {
  ClosedMonth,
  ClosedMonthCardRow,
} from "@/lib/firebase/schema/closed-months";
import { formatCurrency } from "@/lib/formatters";
import {
  cardTotalBalance,
  isCardTotalAssumed,
} from "@/lib/reconciliation/card-expenses";

export interface ReconcileClosedInputsViewProps {
  closed: ClosedMonth;
}

function amountText(amount: number | undefined): string {
  return amount === undefined ? COPY.notEntered : formatCurrency(amount);
}

/**
 * The month counted the card's blank total as its statement balance. A month
 * that listed the card as missing counted nothing for it, as did any month
 * closed before a blank total counted.
 */
function isAssumedAtClose(card: ClosedMonthCardRow, closed: ClosedMonth) {
  return (
    isCardTotalAssumed(card) && !closed.outcome.missingCardIds.includes(card.id)
  );
}

const ROW = "flex items-center gap-3 text-sm";
const NAME = "min-w-0 flex-1 break-words";
const HEADING = "mb-3 text-sm font-semibold";

/**
 * A closed month's inputs, as text: each row with the name and value it had
 * when the month closed. A Bill payment keeps its date. A bill never entered
 * shows the expected amount the month counted, marked "est.", as does a card
 * total left blank, which counted as the statement balance. A holding never
 * entered shows the estimate the month counted, marked "est." too.
 */
export function ReconcileClosedInputsView({
  closed,
}: ReconcileClosedInputsViewProps) {
  // Since #1291 each row is one payment of a Bill, with its date.
  const billsHeading = closed.expenses.some(({ dueOn }) => dueOn !== undefined)
    ? COPY.reservedBillsHeading
    : COPY.expensesHeading;
  return (
    <div className="space-y-6">
      {closed.accounts.length > 0 && (
        <section>
          <h3 className={HEADING}>{COPY.accountsHeading}</h3>
          <ul aria-label={COPY.accountsHeading} className="space-y-2">
            {closed.accounts.map((account) => (
              <li key={account.id} className={ROW}>
                <span className={NAME}>{account.name}</span>
                <span>{amountText(account.balance)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {closed.expenses.length > 0 && (
        <section>
          <h3 className={HEADING}>{billsHeading}</h3>
          <ul aria-label={billsHeading} className="space-y-2">
            {closed.expenses.map((expense) => (
              <li key={expense.id} className={ROW}>
                <span className={NAME}>{expense.name}</span>
                {expense.dueOn !== undefined && (
                  <span className="text-xs text-muted-foreground">
                    {formatCalendarDayNoYear(expense.dueOn)}
                  </span>
                )}
                {expense.estimated && (
                  <InfoTooltip
                    className="text-xs text-muted-foreground"
                    label={COPY.estimatedHint}
                  >
                    {COPY.estimatedMarker}
                  </InfoTooltip>
                )}
                <span>{formatCurrency(expense.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {closed.cards.length > 0 && (
        <section>
          <h3 className={HEADING}>{COPY.cardsHeading}</h3>
          <ul aria-label={COPY.cardsHeading} className="space-y-2">
            {closed.cards.map((card) => (
              <li key={card.id} className={ROW}>
                <span className={NAME}>{card.name}</span>
                <span>
                  {COPY.statementBalanceLabel}{" "}
                  {amountText(card.statementBalance)}
                </span>
                {isAssumedAtClose(card, closed) && (
                  <InfoTooltip
                    className="text-xs text-muted-foreground"
                    label={COPY.assumedTotalHint}
                  >
                    {COPY.estimatedMarker}
                  </InfoTooltip>
                )}
                <span>
                  {COPY.totalBalanceLabel}{" "}
                  {amountText(
                    isAssumedAtClose(card, closed)
                      ? cardTotalBalance(card)
                      : card.totalBalance,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3 className={HEADING}>{COPY.holdingsHeading}</h3>
        <ul aria-label={COPY.holdingsHeading} className="space-y-2">
          {closed.holdings.map((holding) => (
            <li key={holding.id} className={ROW}>
              <span className={NAME}>{holding.name}</span>
              {holding.estimated && (
                <InfoTooltip
                  className="text-xs text-muted-foreground"
                  label={COPY.estimatedHoldingHint}
                >
                  {COPY.estimatedMarker}
                </InfoTooltip>
              )}
              <span>{amountText(holding.balance)}</span>
            </li>
          ))}
          {/* Since #1080 a month can close having sold more than it bought. */}
          <li className={ROW}>
            <span className={NAME}>
              {closed.alreadyInvested < 0
                ? COPY.alreadySoldLabel
                : COPY.alreadyInvestedLabel}
            </span>
            <span>{formatCurrency(Math.abs(closed.alreadyInvested))}</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
