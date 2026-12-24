"use client";

import { useId } from "react";

import { FieldLabel } from "@/components/field-label/FieldLabel";
import { Select } from "@/components/ui/select";
import { compareAccounts } from "@/lib/accounts/account-order";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface CardAccountSelectProps {
  /** The accounts of the one type this role can name. */
  accounts: ReconciliationAccount[];
  /** Undefined for any account of the type. */
  accountId: string | undefined;
  anyAccountLabel: string;
  disabled?: boolean;
  hint: string;
  label: string;
  onAccountChange: (accountId: string | undefined) => void;
}

/**
 * One of a card's accounts: any account of its type, or one of them by name.
 * Hidden when the type has no account to choose.
 */
export function CardAccountSelect({
  accounts,
  accountId,
  anyAccountLabel,
  disabled = false,
  hint,
  label,
  onAccountChange,
}: CardAccountSelectProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;
  const choices = accounts.toSorted(compareAccounts);

  return (
    choices.length > 0 && (
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={selectId} optional>
          {label}
        </FieldLabel>
        <Select
          id={selectId}
          disabled={disabled}
          value={accountId ?? ""}
          aria-describedby={hintId}
          onChange={(e) => {
            onAccountChange(e.target.value === "" ? undefined : e.target.value);
          }}
        >
          <option value="">{anyAccountLabel}</option>
          {choices.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </Select>
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      </div>
    )
  );
}
