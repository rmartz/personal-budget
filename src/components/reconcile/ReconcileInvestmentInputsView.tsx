"use client";

import Link from "next/link";
import { useId } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { AMOUNT_ASIDE_CLASS } from "@/components/reconcile/amount-row-columns";
import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { RECONCILE_INVESTMENT_INPUTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileInvestmentInputsView.copy";
import { Label } from "@/components/ui/label";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { formatCurrency } from "@/lib/formatters";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import {
  amountKey,
  type InputFieldKey,
} from "@/lib/reconciliation/input-fields";

export interface ReconcileInvestmentInputsViewProps {
  /**
   * "Already invested this month" as entered before trades were recorded;
   * it counts only while the month has no recorded trade.
   */
  alreadyInvested: number | undefined;
  /** How each field's latest edit is saving, by field key. */
  fieldSaves?: Record<InputFieldKey, FieldSave>;
  /** Resends the month's failed edits, from a field's failed mark. */
  onRetrySave?: () => void;
  /** A holding couldn't be read, so `holdings` leaves it out. */
  hasUnreadableHolding?: boolean;
  holdingBalances: Record<string, number | undefined>;
  holdings: InvestmentAccount[];
  onHoldingBalanceChange: (
    holdingId: string,
    balance: number | undefined,
  ) => void;
  /**
   * The month's recorded trades, buys less sales (#1080); undefined while it
   * has none.
   */
  recordedNetTraded: number | undefined;
}

function tradedText(net: number): string {
  const amount = formatCurrency(Math.abs(net));
  return net < 0 ? COPY.netSold({ amount }) : COPY.netBought({ amount });
}

export function ReconcileInvestmentInputsView({
  alreadyInvested,
  fieldSaves = {},
  onRetrySave,
  hasUnreadableHolding = false,
  holdingBalances,
  holdings,
  onHoldingBalanceChange,
  recordedNetTraded,
}: ReconcileInvestmentInputsViewProps) {
  const instanceId = useId();
  // What was entered before trades counts only until one is recorded.
  const enteredBefore =
    recordedNetTraded === undefined && (alreadyInvested ?? 0) !== 0
      ? alreadyInvested
      : undefined;
  const traded = recordedNetTraded ?? enteredBefore;

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">{COPY.heading}</h3>
      {holdings.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {hasUnreadableHolding ? COPY.unreadableState : COPY.emptyState}
        </p>
      ) : (
        <ul className="space-y-3">
          {holdings.map((holding) => (
            <li key={holding.id} className="flex items-center gap-3">
              <Label
                htmlFor={`${instanceId}-holding-${holding.id}`}
                className="min-w-0 flex-1 truncate text-sm"
              >
                {holding.name}
              </Label>
              <CurrencyInput
                id={`${instanceId}-holding-${holding.id}`}
                aria-label={COPY.holdingBalanceAriaLabel(holding.name)}
                aria-describedby={`${instanceId}-holding-${holding.id}-save`}
                className="w-36 text-right"
                amount={holdingBalances[holding.id]}
                onAmountChange={(amount) => {
                  onHoldingBalanceChange(holding.id, amount);
                }}
              />
              <span className={AMOUNT_ASIDE_CLASS} />
              <ReconcileFieldSaveView
                id={`${instanceId}-holding-${holding.id}-save`}
                label={holding.name}
                onRetry={onRetrySave}
                save={fieldSaves[amountKey("holdingBalances", holding.id)]}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-1">
        <div className="flex items-center gap-3 text-sm">
          <span className="min-w-0 flex-1">{COPY.tradedLabel}</span>
          <span className="tabular-nums">
            {traded === undefined || traded === 0
              ? COPY.noTrades
              : tradedText(traded)}
          </span>
        </div>
        {enteredBefore !== undefined && (
          <p className="text-xs text-muted-foreground">
            {COPY.enteredBeforeTradesHint}
          </p>
        )}
        <Link
          href="/investments"
          className="text-xs text-primary hover:underline"
        >
          {COPY.recordTradesLink}
        </Link>
      </div>
    </section>
  );
}
