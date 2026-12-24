"use client";

import { useId, useState } from "react";

import { PRIMARY_ACCOUNT_FIELD_COPY as COPY } from "@/components/accounts/PrimaryAccountField/PrimaryAccountField.copy";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { payingAccounts } from "@/lib/expenses/paid-from";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface PrimaryAccountFieldProps {
  accounts: ReconciliationAccount[];
  /** The account chosen; undefined lets Reconcile pick it. */
  chosenAccountId?: string;
  /** Saves the choice; undefined clears it. */
  onPrimaryAccountChange: (accountId: string | undefined) => Promise<void>;
}

/**
 * Chooses the Everyday account every recommended transfer goes through
 * (#1212), so a balance change never moves it. Blank lets Reconcile pick,
 * which a choice that is no longer an Everyday account reads as.
 */
export function PrimaryAccountField({
  accounts,
  chosenAccountId,
  onPrimaryAccountChange,
}: PrimaryAccountFieldProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;
  const [saveFailed, setSaveFailed] = useState(false);
  const everyday = payingAccounts(accounts);
  const value = everyday.some((a) => a.id === chosenAccountId)
    ? (chosenAccountId ?? "")
    : "";

  async function choose(accountId: string | undefined): Promise<void> {
    setSaveFailed(false);
    try {
      await onPrimaryAccountChange(accountId);
    } catch {
      setSaveFailed(true);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={selectId}>{COPY.label}</Label>
      <Select
        id={selectId}
        aria-describedby={hintId}
        className={value === "" ? "text-muted-foreground" : undefined}
        value={value}
        onChange={(e) => {
          void choose(e.target.value === "" ? undefined : e.target.value);
        }}
      >
        <option value="">{COPY.letReconcilePick}</option>
        {everyday.map((account) => (
          <option key={account.id} value={account.id}>
            {account.name}
          </option>
        ))}
      </Select>
      <p id={hintId} className="text-xs text-muted-foreground">
        {COPY.hint}
      </p>
      {saveFailed && (
        <p role="alert" className="text-sm text-destructive">
          {COPY.saveFailed}
        </p>
      )}
    </div>
  );
}
