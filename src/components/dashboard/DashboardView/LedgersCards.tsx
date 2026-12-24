"use client";

import { LedgerBalancesCard } from "@/components/dashboard/DashboardView/LedgerBalancesCard";
import {
  LedgersCard,
  type LedgersCardProps,
} from "@/components/dashboard/DashboardView/LedgersCard";
import { RecentTransactionsCard } from "@/components/dashboard/DashboardView/RecentTransactionsCard";

export type LedgersCardsProps = LedgersCardProps;

/**
 * The Ledgers' figures as three grid cells (#1278): the total, each Ledger's
 * balance and the latest transactions. Ledger Balances shows with two or more
 * Ledgers, and Recent Transactions with any. While the Ledgers load, both
 * hold their cells with a skeleton, so the cards after them don't jump when
 * they arrive. On a wide screen a list of transactions spans two rows beside
 * the smaller cards, and on two columns runs full width under the first two.
 */
export function LedgersCards(props: LedgersCardsProps) {
  const { ledgers, status, transactions } = props;
  const isLoading = status === "loading";
  const isReady = status === "ready";
  const hasBalances = isLoading || (isReady && ledgers.length > 1);
  const hasRecent = isLoading || (isReady && ledgers.length > 0);
  // Only a list of transactions needs the taller, wider space.
  const isRecentTall = isLoading || (transactions?.length ?? 0) > 0;

  return (
    <>
      <LedgersCard {...props} />
      {hasBalances && (
        <LedgerBalancesCard
          isOutOfDate={props.isOutOfDate}
          ledgers={ledgers}
          status={status}
        />
      )}
      {hasRecent && (
        <RecentTransactionsCard
          className={
            !isRecentTall
              ? undefined
              : hasBalances
                ? "sm:col-span-2 lg:col-span-1 lg:row-span-2"
                : "lg:row-span-2"
          }
          ledgers={ledgers}
          status={status}
          transactions={transactions}
        />
      )}
    </>
  );
}
