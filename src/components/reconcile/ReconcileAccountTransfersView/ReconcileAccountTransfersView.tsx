"use client";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileAccountTransfersView/ReconcileAccountTransfersView.copy";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { currencyFormatter } from "@/lib/formatters";
import type { AccountTransfer } from "@/lib/reconciliation/account-transfers";
import type { AccountTrade } from "@/lib/reconciliation/trade-settlements";

export interface ReconcileAccountTransfersViewProps {
  /** Names by id: the month's accounts, or a closed month's snapshot rows. */
  accounts: Pick<ReconciliationAccount, "id" | "name">[];
  /**
   * An account is still below its target and no account has cash to give it,
   * so an empty list means nothing can move rather than nothing needs to.
   */
  belowTarget?: boolean;
  primaryAccountId: string;
  /**
   * The primary account was worked out rather than chosen. Absent on a month
   * closed before it was stored, when every primary was worked out.
   */
  primaryInferred?: boolean;
  /** The recommended trade and its amount, settled by `tradeAccountId`. */
  trade?: "buy" | "none" | "sell";
  tradeAccountId?: string;
  tradeAmount?: number;
  /**
   * The trade by the account each part settles through (#1186), a line each.
   * Absent from months closed before it: one line for `tradeAccountId`.
   */
  tradeSettlements?: AccountTrade[];
  transfers: AccountTransfer[];
}

/**
 * The month's transfers between named accounts, every one to or from the
 * primary account, with the trade as a line for each account it settles
 * through.
 */
export function ReconcileAccountTransfersView({
  accounts,
  belowTarget = false,
  primaryAccountId,
  primaryInferred = true,
  trade = "none",
  tradeAccountId,
  tradeAmount = 0,
  tradeSettlements,
  transfers,
}: ReconcileAccountTransfersViewProps) {
  const nameOf = (id: string) =>
    accounts.find((a) => a.id === id)?.name ?? COPY.deletedAccount;
  const tradeLines =
    trade === "none"
      ? []
      : (tradeSettlements?.map(({ accountId, amount }) => ({
          accountId,
          amount: Math.abs(amount),
        })) ?? [
          {
            accountId: tradeAccountId ?? primaryAccountId,
            amount: tradeAmount,
          },
        ]);

  return (
    <div className="space-y-2 text-sm">
      {transfers.length > 0 && (
        <p className="text-muted-foreground">
          <InfoTooltip
            label={primaryInferred ? COPY.hubInferredHint : COPY.hubChosenHint}
          >
            {primaryInferred
              ? COPY.hubInferred({ account: nameOf(primaryAccountId) })
              : COPY.hub({ account: nameOf(primaryAccountId) })}
          </InfoTooltip>
        </p>
      )}
      <ul className="space-y-2">
        {tradeLines.map(({ accountId, amount }) => (
          <li
            key={`trade-${accountId}`}
            className="flex items-center justify-between gap-2"
          >
            <span>
              {trade === "buy"
                ? COPY.buyFrom({ account: nameOf(accountId) })
                : COPY.sellInto({ account: nameOf(accountId) })}
            </span>
            <span className="font-medium tabular-nums">
              {currencyFormatter.format(amount)}
            </span>
          </li>
        ))}
        {transfers.map((transfer) => (
          <li
            key={`${transfer.fromAccountId}-${transfer.toAccountId}`}
            className="flex items-center justify-between gap-2"
          >
            <span>
              {COPY.transfer({
                from: nameOf(transfer.fromAccountId),
                to: nameOf(transfer.toAccountId),
              })}
            </span>
            <span className="font-medium tabular-nums">
              {currencyFormatter.format(transfer.amount)}
            </span>
          </li>
        ))}
      </ul>
      {transfers.length === 0 && (
        <p className="text-muted-foreground">
          {belowTarget ? COPY.nothingToMove[trade] : COPY.emptyState[trade]}
        </p>
      )}
    </div>
  );
}
