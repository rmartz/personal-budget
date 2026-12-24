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
 * Ledgers, and Recent Transactions with any. Until the Ledgers are known,
 * both hold their cells with a skeleton, so the cards after them don't jump
 * when they arrive. On a wide screen a list of transactions spans two rows beside
 * the smaller cards, and on two columns runs full width under the first two.
 */
export function LedgersCards(props: LedgersCardsProps) {
  const { ledgers, status, transactions } = props;
  // While nothing is known yet, hold every cell; once the Ledgers are
  // known (the transactions may still be loading), go by their count.
  const isUnknown = status === "loading" && ledgers.length === 0;
  const hasData = status !== "error";
  const hasBalances = isUnknown || (hasData && ledgers.length > 1);
  const hasRecent = isUnknown || (hasData && ledgers.length > 0);
  // Only a list of transactions, or one still loading, needs the taller,
  // wider space.
  const isRecentTall =
    (status === "loading" && transactions === undefined) ||
    (transactions?.length ?? 0) > 0;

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
          isOutOfDate={props.isOutOfDate}
          ledgers={ledgers}
          status={status}
          transactions={transactions}
        />
      )}
    </>
  );
}
