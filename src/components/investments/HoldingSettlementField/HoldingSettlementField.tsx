"use client";

import { useId } from "react";

import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { HOLDING_SETTLEMENT_FIELD_COPY as COPY } from "@/components/investments/HoldingSettlementField/HoldingSettlementField.copy";
import { Select } from "@/components/ui/select";
import {
  ACCOUNT_TIER_ORDER,
  compareAccounts,
} from "@/lib/accounts/account-order";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface HoldingSettlementFieldProps {
  /** Undefined until the accounts load, when a note replaces the choice. */
  accounts: ReconciliationAccount[] | undefined;
  disabled?: boolean;
  onSettlementAccountChange: (accountId: string | undefined) => void;
  /** Undefined for the account Reconcile chooses. */
  settlementAccountId: string | undefined;
}

/**
 * The cash account a holding's trades settle through, any cash account
 * grouped by type, or the one Reconcile chooses. Hidden when there is no
 * cash account to choose.
 */
export function HoldingSettlementField({
  accounts,
  disabled = false,
  onSettlementAccountChange,
  settlementAccountId,
}: HoldingSettlementFieldProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;
  // Grouped by type in the order the Accounts page lists them.
  const groups = ACCOUNT_TIER_ORDER.map((tier) => ({
    accounts: (accounts ?? [])
      .filter((a) => a.tier === tier)
      .toSorted(compareAccounts),
    tier,
  })).filter((g) => g.accounts.length > 0);

  return (
    <div className="flex flex-col gap-1.5">
      {accounts === undefined && (
        <p role="status" className="text-sm text-muted-foreground">
          {COPY.notLoaded}
        </p>
      )}
      {groups.length > 0 && (
        <>
          <FieldLabel htmlFor={selectId} optional>
            {COPY.label}
          </FieldLabel>
          <Select
            id={selectId}
            disabled={disabled}
            value={settlementAccountId ?? ""}
            aria-describedby={hintId}
            onChange={(e) => {
              onSettlementAccountChange(
                e.target.value === "" ? undefined : e.target.value,
              );
            }}
          >
            <option value="">{COPY.chosenByReconcile}</option>
            {groups.map(({ accounts: tierAccounts, tier }) => (
              <optgroup key={tier} label={ACCOUNTS_PAGE_COPY.tierLabels[tier]}>
                {tierAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
          <p id={hintId} className="text-sm text-muted-foreground">
            {COPY.hint}
          </p>
        </>
      )}
    </div>
  );
}
