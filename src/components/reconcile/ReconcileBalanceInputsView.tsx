"use client";

import { useId } from "react";

import { CurrencyInput } from "@/components/currency-input";
import { AMOUNT_WIDTH_CLASS } from "@/components/reconcile/amount-row-columns";
import { AMOUNT_ASIDE_CLASS } from "@/components/reconcile/amount-row-columns";
import { RECONCILE_BALANCE_INPUTS_COPY } from "@/components/reconcile/ReconcileBalanceInputsView.copy";
import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { Label } from "@/components/ui/label";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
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
  /** Resends the month's failed edits, from a field's failed mark. */
  onRetrySave?: () => void;
  onAccountBalanceChange: (
    accountId: string,
    balance: number | undefined,
  ) => void;
}

export function ReconcileBalanceInputsView({
  accounts,
  accountBalances,
  fieldSaves = {},
  onRetrySave,
  onAccountBalanceChange,
}: ReconcileBalanceInputsViewProps) {
  const instanceId = useId();

  return accounts.length === 0 ? (
    <p className="text-sm text-muted-foreground">
      {RECONCILE_BALANCE_INPUTS_COPY.emptyState}
    </p>
  ) : (
    <div className="space-y-6">
      {accounts.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold">
            {RECONCILE_BALANCE_INPUTS_COPY.accountsSectionHeading}
          </h3>
          <ul className="space-y-3">
            {accounts.map((account) => {
              const inputId = `${instanceId}-account-balance-${account.id}`;
              const currentValue = accountBalances[account.id];
              return (
                <li key={account.id} className="flex items-center gap-3">
                  <Label
                    htmlFor={inputId}
                    className="min-w-0 flex-1 text-sm break-words"
                  >
                    {account.name}
                  </Label>
                  <CurrencyInput
                    id={inputId}
                    aria-label={RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel(
                      account.name,
                    )}
                    aria-describedby={`${inputId}-save`}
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
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
