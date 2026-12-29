"use client";

import { useMemo } from "react";

import { useCreditCards } from "@/hooks/use-credit-cards";
import { useHoldingValues } from "@/hooks/use-holding-values";
import { useInvestmentAccounts } from "@/hooks/use-investment-accounts";
import { useInvestmentTrades } from "@/hooks/use-investment-trades";
import { useLedgersInMonth } from "@/hooks/use-ledgers-in-month";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { usePrimaryAccountSetting } from "@/hooks/use-primary-account-setting";
import { useReconciliationAccounts } from "@/hooks/use-reconciliation-accounts";
import { useReconciliationPosture } from "@/hooks/use-reconciliation-posture";
import {
  estimateHoldingValues,
  monthEstimateWindow,
} from "@/lib/investment-trades/holding-estimate";
import { billsByAccount } from "@/lib/reconciliation/bill-groups";
import { cardPayments } from "@/lib/reconciliation/card-payments";
import { countedBills } from "@/lib/reconciliation/counted-bills";
import { setupForMonth } from "@/lib/reconciliation/month-setup";
import { withNetTraded } from "@/lib/reconciliation/net-traded";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import type { BalanceEntryTimes } from "@/lib/reconciliation/recorded-trade-cash";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";

const NO_AMOUNTS: Record<string, number | undefined> = {};

/**
 * Combines the user's accounts, credit cards, investment holdings, posture and
 * the month's ledger figures and Bill payments with the values entered for the
 * month, and runs the reconciliation engine over them. What was added in a
 * later month with nothing entered for this one is left out of the outcome
 * (`setupForMonth`), as the server leaves it out when the month closes. Its
 * account, card and holding rows still show, blank and not asked for, so a
 * balance can be entered for one that already existed then. The computation
 * lives in the pure `calculateReconciliation`, so a server path can run it too.
 */
export function useReconciliation(
  uid: string,
  month: string,
  entries: ReconciliationEntryValues,
  /** When each cash and holding balance was entered (#1210). */
  enteredAt?: BalanceEntryTimes,
  /** Bill payment amounts entered and not stored yet, by payment id (#1291). */
  billAmounts: Record<string, number | undefined> = NO_AMOUNTS,
) {
  const accountsQuery = useReconciliationAccounts(uid);
  const cardsQuery = useCreditCards(uid);
  const holdingsQuery = useInvestmentAccounts(uid);
  const tradesQuery = useInvestmentTrades(uid);
  const valuesQuery = useHoldingValues(uid);
  const postureQuery = useReconciliationPosture(uid);
  const primaryQuery = usePrimaryAccountSetting(uid);
  // The month's figures count the transactions dated by the browser's today
  // (#1157).
  const postedThrough = usePostedThroughDay();
  const figuresQuery = useLedgersInMonth(
    uid,
    month,
    postedThrough,
    billAmounts,
  );

  const { creditCards: cards, loadedCards } = cardsQuery;
  const accounts = accountsQuery.reconciliationAccounts;
  const holdings = holdingsQuery.accounts;
  const monthSetup = useMemo(
    () =>
      setupForMonth(
        month,
        {
          accounts,
          cards,
          holdings,
        },
        entries,
      ),
    [accounts, cards, entries, holdings, month],
  );
  const { posture } = postureQuery;
  const { chosenPrimaryAccountId } = primaryQuery;
  const { billPayments, ledgers } = figuresQuery;

  // A holding with no balance entered counts at its last entered value plus
  // the trades since (#1080), through the browser's today.
  const holdingEstimates = useMemo(
    () =>
      estimateHoldingValues(
        monthSetup.holdings.map(({ id }) => id),
        valuesQuery.values,
        tradesQuery.trades,
        monthEstimateWindow(month, postedThrough),
      ),
    [
      month,
      monthSetup.holdings,
      postedThrough,
      tradesQuery.trades,
      valuesQuery.values,
    ],
  );

  const inputs = useMemo(
    () => ({
      // What was already traded comes from the month's recorded trades once
      // it has one (#1080).
      ...withNetTraded(entries, month, tradesQuery.trades, enteredAt),
      ...monthSetup,
      ...(chosenPrimaryAccountId !== undefined
        ? { chosenPrimaryAccountId }
        : {}),
      billPayments,
      estimatedHoldingBalances: Object.fromEntries(
        Object.entries(holdingEstimates).map(([id, { amount }]) => [
          id,
          amount,
        ]),
      ),
      // A balance not entered yet is entered today once it is, so its
      // account's Bills show ahead of it.
      cashEnteredOn: Object.fromEntries(
        monthSetup.accounts.map(({ id }) => [
          id,
          entries.cashEnteredOn[id] ?? postedThrough,
        ]),
      ),
      ledgers: ledgers ?? [],
      posture,
    }),
    [
      billPayments,
      chosenPrimaryAccountId,
      enteredAt,
      entries,
      holdingEstimates,
      ledgers,
      month,
      monthSetup,
      postedThrough,
      posture,
      tradesQuery.trades,
    ],
  );
  const calculated = useMemo(() => calculateReconciliation(inputs), [inputs]);

  // The very payments the outcome counted, for the rows that list them.
  const accountBills = useMemo(
    () => billsByAccount(countedBills(inputs), inputs.accounts),
    [inputs],
  );

  const primaryAccountId =
    calculated.result?.primaryAccountId ?? chosenPrimaryAccountId;
  // From the same setup and balances as the outcome, so each statement is
  // listed under the account whose target pays it (#1211).
  const payments = useMemo(
    () =>
      cardPayments({
        accountBalances: entries.accountBalances,
        accounts: monthSetup.accounts,
        cardBalances: entries.cardBalances,
        // Every card with an input row, so each names its payer: one the
        // month leaves out has nothing entered, so it owes 0.
        cards,
        // The month's Primary account, chosen or inferred, which the targets
        // put Everyday's unassigned bills on.
        ...(primaryAccountId !== undefined ? { primaryAccountId } : {}),
      }),
    [
      cards,
      primaryAccountId,
      entries.accountBalances,
      entries.cardBalances,
      monthSetup.accounts,
    ],
  );

  // Without every holding the investments look short by its balance, and the
  // recommendation would say to buy it again. Without every recorded trade,
  // it could repeat one.
  const hasUnreadableHolding =
    holdingsQuery.hasUnreadable ||
    tradesQuery.hasUnreadable ||
    valuesQuery.hasUnreadable;
  const outcome = hasUnreadableHolding
    ? { ...calculated, result: undefined }
    : calculated;

  return {
    /** The Bill payments the outcome counted, by account (#1291). */
    accountBills,
    accounts,
    /** Each card's statement owed, on the Everyday account that pays it. */
    cardPayments: payments,
    cards,
    error:
      accountsQuery.error ??
      cardsQuery.error ??
      holdingsQuery.error ??
      tradesQuery.error ??
      valuesQuery.error ??
      postureQuery.error ??
      primaryQuery.error ??
      figuresQuery.error ??
      undefined,
    /** The ledgers have loaded and there are none. */
    hasNoLedgers: ledgers?.length === 0,
    /**
     * A holding, recorded trade or holding value couldn't be read, so
     * `outcome` has no result.
     */
    hasUnreadableHolding,
    /** What each holding is estimated at, where it has a value to start from. */
    holdingEstimates,
    holdings,
    isLoading:
      accountsQuery.isLoading ||
      cardsQuery.isLoading ||
      holdingsQuery.isLoading ||
      tradesQuery.isLoading ||
      valuesQuery.isLoading ||
      postureQuery.isLoading ||
      primaryQuery.isLoading ||
      figuresQuery.isLoading,
    /**
     * A fetch of the ledger figures or cards is under way, or waiting for the
     * network. The rest update live.
     */
    isRefreshing: figuresQuery.isRefreshing || cardsQuery.isFetching,
    loadedAccounts: accountsQuery.loadedAccounts,
    loadedCards,
    outcome,
    posture,
    /** Every investment trade the user recorded, in any month. */
    trades: tradesQuery.trades,
    /** The ledger figures or cards shown are the last good ones. */
    refreshFailed: figuresQuery.refreshFailed || cardsQuery.refreshFailed,
  };
}
