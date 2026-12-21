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
 * A balance from an earlier month is faded, with a note saying why.
 */
export function AccountDetail({ figures, tierLabel }: AccountDetailProps) {
  const { balance, reserve, staleNote } = figures;
  return (
    <span className="text-xs text-muted-foreground">
      {tierLabel}
      {reserve !== undefined && ACCOUNTS_PAGE_COPY.detailSeparator}
      {staleNote === undefined ? (
        balance
      ) : (
        <InfoTooltip label={staleNote} className="opacity-60">
          {balance}
        </InfoTooltip>
      )}
      {balance !== undefined && reserve !== undefined && " "}
      {reserve}
    </span>
  );
}
