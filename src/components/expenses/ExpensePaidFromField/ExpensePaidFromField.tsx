"use client";

import { useId } from "react";

import { EXPENSE_PAID_FROM_FIELD_COPY as COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  ANY_EVERYDAY_ACCOUNT,
  type ExpensePaidFrom,
  payingAccounts,
} from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface ExpensePaidFromFieldProps {
  /** Undefined until the accounts load, when a note replaces the choice. */
  accounts: ReconciliationAccount[] | undefined;
  /** Undefined until the cards load, when a note replaces the choice. */
  cards: CreditCard[] | undefined;
  onPaidFromChange: (paidFrom: ExpensePaidFrom) => void;
  paidFrom: ExpensePaidFrom;
}

// The select's values: blank for any Everyday account, else the kind and id.
function valueOf(paidFrom: ExpensePaidFrom): string {
  switch (paidFrom.kind) {
    case "account":
      return `account:${paidFrom.accountId}`;
    case "card":
      return `card:${paidFrom.cardId}`;
    case "everyday":
      return "";
  }
}

function paidFromValue(value: string): ExpensePaidFrom {
  const [kind, ...rest] = value.split(":");
  const id = rest.join(":");
  if (kind === "account") return { accountId: id, kind: "account" };
  if (kind === "card") return { cardId: id, kind: "card" };
  return ANY_EVERYDAY_ACCOUNT;
}

/**
 * What an expense is paid from: any Everyday account, one Everyday account, or
 * a credit card, grouped under headings. Hidden when there is neither an
 * Everyday account nor a card to choose.
 */
export function ExpensePaidFromField({
  accounts,
  cards,
  onPaidFromChange,
  paidFrom,
}: ExpensePaidFromFieldProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;
  const everyday = accounts === undefined ? [] : payingAccounts(accounts);
  const cardChoices = cards ?? [];
  const isLoaded = accounts !== undefined && cards !== undefined;
  const hasChoice = everyday.length > 0 || cardChoices.length > 0;

  return (
    <div className="flex flex-col gap-1.5">
      {!isLoaded && (
        <p role="status" className="text-sm text-muted-foreground">
          {COPY.notLoaded}
        </p>
      )}
      {isLoaded && hasChoice && (
        <>
          <Label htmlFor={selectId}>{COPY.label}</Label>
          <Select
            id={selectId}
            value={valueOf(paidFrom)}
            aria-describedby={paidFrom.kind === "card" ? hintId : undefined}
            onChange={(e) => {
              onPaidFromChange(paidFromValue(e.target.value));
            }}
          >
            <optgroup label={COPY.everydayAccountsGroup}>
              <option value="">{COPY.anyEverydayAccount}</option>
              {everyday.map((account) => (
                <option key={account.id} value={`account:${account.id}`}>
                  {account.name}
                </option>
              ))}
            </optgroup>
            {cardChoices.length > 0 && (
              <optgroup label={COPY.creditCardsGroup}>
                {cardChoices.map((card) => (
                  <option key={card.id} value={`card:${card.id}`}>
                    {card.name}
                  </option>
                ))}
              </optgroup>
            )}
          </Select>
          {paidFrom.kind === "card" && (
            <p id={hintId} className="text-xs text-muted-foreground">
              {COPY.cardHint}
            </p>
          )}
        </>
      )}
    </div>
  );
}
