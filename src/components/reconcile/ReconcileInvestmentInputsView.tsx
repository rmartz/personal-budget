"use client";

import { useId } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  AMOUNT_ASIDE_CLASS,
  AMOUNT_WIDTH_CLASS,
} from "@/components/reconcile/amount-row-columns";
import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { RECONCILE_INVESTMENT_INPUTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileInvestmentInputsView.copy";
import { Label } from "@/components/ui/label";
import { formatCalendarDay } from "@/lib/dates";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import type { HoldingEstimate } from "@/lib/investment-trades/holding-estimate";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import {
  amountKey,
  type InputFieldKey,
} from "@/lib/reconciliation/input-fields";
import { cn } from "@/lib/utils";

export interface ReconcileInvestmentInputsViewProps {
  /** How each field's latest edit is saving, by field key. */
  fieldSaves?: Record<InputFieldKey, FieldSave>;
  /** Resends the month's failed edits, from a field's failed mark. */
  onRetrySave?: () => void;
  /** A holding couldn't be read, so `holdings` leaves it out. */
  hasUnreadableHolding?: boolean;
  holdingBalances: Record<string, number | undefined>;
  /**
   * What each holding is estimated at from its last entered value and the
   * trades since (#1080); a holding with no balance entered counts at it.
   */
  holdingEstimates?: Record<string, HoldingEstimate>;
  holdings: InvestmentAccount[];
  onHoldingBalanceChange: (
    holdingId: string,
    balance: number | undefined,
  ) => void;
}

export function ReconcileInvestmentInputsView({
  fieldSaves = {},
  onRetrySave,
  hasUnreadableHolding = false,
  holdingBalances,
  holdingEstimates = {},
  holdings,
  onHoldingBalanceChange,
}: ReconcileInvestmentInputsViewProps) {
  const instanceId = useId();

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">{COPY.heading}</h3>
      {holdings.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {hasUnreadableHolding ? COPY.unreadableState : COPY.emptyState}
        </p>
      ) : (
        <ul className="space-y-3">
          {holdings.map((holding) => {
            const estimate =
              holdingBalances[holding.id] === undefined
                ? holdingEstimates[holding.id]
                : undefined;
            return (
              <li key={holding.id} className="flex items-center gap-3">
                <Label
                  htmlFor={`${instanceId}-holding-${holding.id}`}
                  className="min-w-0 flex-1 text-sm break-words"
                >
                  {holding.name}
                </Label>
                <CurrencyInput
                  id={`${instanceId}-holding-${holding.id}`}
                  aria-label={COPY.holdingBalanceAriaLabel(holding.name)}
                  aria-describedby={`${instanceId}-holding-${holding.id}-save`}
                  className={cn(AMOUNT_WIDTH_CLASS, "text-right")}
                  placeholderAmount={estimate?.amount}
                  amount={holdingBalances[holding.id]}
                  onAmountChange={(amount) => {
                    onHoldingBalanceChange(holding.id, amount);
                  }}
                />
                <span className={AMOUNT_ASIDE_CLASS}>
                  {estimate !== undefined && (
                    <InfoTooltip
                      className="text-xs text-muted-foreground"
                      label={COPY.estimatedHint({
                        since: formatCalendarDay(estimate.since),
                      })}
                    >
                      {COPY.estimatedMarker}
                    </InfoTooltip>
                  )}
                </span>
                <ReconcileFieldSaveView
                  id={`${instanceId}-holding-${holding.id}-save`}
                  label={holding.name}
                  onRetry={onRetrySave}
                  save={fieldSaves[amountKey("holdingBalances", holding.id)]}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
