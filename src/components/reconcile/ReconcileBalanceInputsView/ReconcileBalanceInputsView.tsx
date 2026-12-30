"use client";

import { useId } from "react";

import { CurrencyInput } from "@/components/currency-input";
import {
  AMOUNT_ASIDE_CLASS,
  AMOUNT_WIDTH_CLASS,
} from "@/components/reconcile/amount-row-columns";
import { ReconcileBalanceEntryView } from "@/components/reconcile/ReconcileBalanceInputsView/ReconcileBalanceEntryView";
import { RECONCILE_BALANCE_INPUTS_COPY } from "@/components/reconcile/ReconcileBalanceInputsView/ReconcileBalanceInputsView.copy";
import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { Label } from "@/components/ui/label";
import type { CalendarDay } from "@/lib/dates";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import {
  amountKey,
  type InputFieldKey,
} from "@/lib/reconciliation/input-fields";
import { cn } from "@/lib/utils";

export interface ReconcileBalanceInputsViewProps {
  accounts: ReconciliationAccount[];
  accountBalances: Record<string, number | undefined>;
  /** How each field's latest edit is saving, by field key. */
  fieldSaves?: Record<InputFieldKey, FieldSave>;
  /** The day each balance was entered, by account id, where it is known. */
  enteredOn?: Record<string, CalendarDay>;
  /**
   * What each account paid of the Bills only a mark counts as paid
   * (`markedPaidByAccount`).
   */
  markedPaidBills?: Record<string, number>;
  /** Enters an account's balance again as it is, as today's (#1352). */
  onAccountBalanceReenter: (accountId: string) => void;
  /** Resends the month's failed edits, from a field's failed mark. */
  onRetrySave?: () => void;
  onAccountBalanceChange: (
    accountId: string,
    balance: number | undefined,
  ) => void;
  today: CalendarDay;
}

/**
 * Each account's balance field, with the day it was entered. The lines about
 * it run under the field on a phone, where the name's column is narrow.
 */
export function ReconcileBalanceInputsView({
  accounts,
  accountBalances,
  fieldSaves = {},
  enteredOn = {},
  markedPaidBills = {},
  onAccountBalanceReenter,
  onRetrySave,
  onAccountBalanceChange,
  today,
}: ReconcileBalanceInputsViewProps) {
  const instanceId = useId();

  return accounts.length === 0 ? (
    <p className="text-sm text-muted-foreground">
      {RECONCILE_BALANCE_INPUTS_COPY.emptyState}
    </p>
  ) : (
    <section>
      <h3 className="mb-3 text-sm font-semibold">
        {RECONCILE_BALANCE_INPUTS_COPY.accountsSectionHeading}
      </h3>
      <ul className="space-y-3">
        {accounts.map((account) => {
          const inputId = `${instanceId}-account-balance-${account.id}`;
          const currentValue = accountBalances[account.id];
          const markedPaid = markedPaidBills[account.id];
          const hasBalance = currentValue !== undefined;
          const hasNote = hasBalance || markedPaid !== undefined;
          return (
            <li
              key={account.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3"
            >
              <div className={cn("min-w-0", hasNote && "sm:self-end")}>
                <Label htmlFor={inputId} className="text-sm break-words">
                  {account.name}
                </Label>
              </div>
              <div
                className={cn(
                  "flex items-center gap-3",
                  hasNote && "sm:row-span-2",
                )}
              >
                <CurrencyInput
                  id={inputId}
                  aria-label={RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel(
                    { name: account.name },
                  )}
                  aria-describedby={[
                    hasBalance && `${inputId}-entered`,
                    markedPaid !== undefined && `${inputId}-paid`,
                    `${inputId}-save`,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  className={cn(AMOUNT_WIDTH_CLASS, "text-right")}
                  amount={currentValue}
                  onAmountChange={(amount) => {
                    onAccountBalanceChange(account.id, amount);
                  }}
                />
                <span className={AMOUNT_ASIDE_CLASS} />
                <ReconcileFieldSaveView
                  id={`${inputId}-save`}
                  label={account.name}
                  onRetry={onRetrySave}
                  save={fieldSaves[amountKey("accountBalances", account.id)]}
                />
              </div>
              {hasNote && (
                <div className="col-span-2 text-xs text-muted-foreground sm:col-span-1 sm:self-start">
                  {hasBalance && (
                    <ReconcileBalanceEntryView
                      enteredOn={enteredOn[account.id]}
                      id={`${inputId}-entered`}
                      name={account.name}
                      onReenter={() => {
                        onAccountBalanceReenter(account.id);
                      }}
                      today={today}
                    />
                  )}
                  {markedPaid !== undefined && (
                    <p id={`${inputId}-paid`}>
                      {RECONCILE_BALANCE_INPUTS_COPY.paidBillsHint({
                        amount: formatCurrency(markedPaid),
                      })}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
