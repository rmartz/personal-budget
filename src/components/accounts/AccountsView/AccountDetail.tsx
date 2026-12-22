"use client";

import type { AccountRowFigures } from "@/components/accounts/AccountsView/account-row-figures";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";

export interface AccountDetailProps {
  figures: AccountRowFigures;
  tierLabel: string;
}

/**
 * The line under an account's name: its type, then its balance and reserve.
 * A balance from an earlier month carries a note saying which; only a stale
 * one (two or more months old) is faded.
 */
export function AccountDetail({ figures, tierLabel }: AccountDetailProps) {
  const { balance, balanceNote, reserve } = figures;
  return (
    <span className="text-xs text-muted-foreground">
      {tierLabel}
      {(balance !== undefined || reserve !== undefined) &&
        ACCOUNTS_PAGE_COPY.detailSeparator}
      {balanceNote === undefined ? (
        balance
      ) : (
        <InfoTooltip
          label={balanceNote.text}
          className={
            balanceNote.freshness === "stale" ? "opacity-60" : undefined
          }
        >
          {balance}
        </InfoTooltip>
      )}
      {balance !== undefined && reserve !== undefined && " "}
      {reserve}
    </span>
  );
}
