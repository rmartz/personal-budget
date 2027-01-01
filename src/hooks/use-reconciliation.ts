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
import type { BalanceEntryTimes } from "@/lib/reconciliation/balance-entry-times";
import { cardPayments } from "@/lib/reconciliation/card-payments";
import { cardReserves } from "@/lib/reconciliation/card-reserves";
import { countedBills } from "@/lib/reconciliation/counted-bills";
import { keptInvestments } from "@/lib/reconciliation/kept-investments";
import {
  countsOnEntryDay,
  oldestEntryDay,
} from "@/lib/reconciliation/ledgers-in-month";
import { monthBills } from "@/lib/reconciliation/month-bills";
import { setupForMonth } from "@/lib/reconciliation/month-setup";
import { withNetTraded } from "@/lib/reconciliation/net-traded";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";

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
) {
  const accountsQuery = useReconciliationAccounts(uid);
  const cardsQuery = useCreditCards(uid);
  const holdingsQuery = useInvestmentAccounts(uid);
  const tradesQuery = useInvestmentTrades(uid);
  const valuesQuery = useHoldingValues(uid);
  const postureQuery = useReconciliationPosture(uid);
  const primaryQuery = usePrimaryAccountSetting(uid);
  // The month's figures count the transactions dated by the browser's today
  // (#1157), and the month's Bill payments, held or paid, whatever their day
  // (#1291).
  const postedThrough = usePostedThroughDay();
  const figuresQuery = useLedgersInMonth(uid, month, postedThrough);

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
  const { billPayments, inMonth } = figuresQuery;
  // A deposit dated after the balances stays scheduled until they are newer
  // (#1359).
  const enteredOn = oldestEntryDay({
    accountBalances: entries.accountBalances,
    accounts: monthSetup.accounts,
    cashEnteredOn: enteredAt?.cashDays,
  });
  const counts = useMemo(
    () => inMonth && countsOnEntryDay(inMonth, enteredOn),
    [enteredOn, inMonth],
  );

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

  // The investments an earlier month kept because cash covered a sale (#1432).
  const kept = useMemo(
    () =>
      keptInvestments({
        holdingIds: holdings.map(({ id }) => id),
        ledgerMonths: counts?.earlierMonths ?? [],
        month,
        pastMonths: inMonth?.pastMonths,
        postedThrough,
        posture,
        trades: tradesQuery.trades,
        values: valuesQuery.values,
      }),
    [
      counts,
      holdings,
      inMonth,
      month,
      postedThrough,
      posture,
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
      ...(counts ?? { ledgers: [] }),
      keptInvestments: kept,
      posture,
    }),
    [
      billPayments,
      chosenPrimaryAccountId,
      counts,
      enteredAt,
      entries,
      holdingEstimates,
      kept,
      month,
      monthSetup,
      posture,
      tradesQuery.trades,
    ],
  );
  const calculated = useMemo(() => calculateReconciliation(inputs), [inputs]);

  // From the same counting as the outcome, so the page lists what it held.
  const bills = useMemo(
    () => monthBills(countedBills(inputs), inputs.accounts),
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

  // The same for each card's pending charges, on the account whose target
  // holds them (#1422).
  const reserves = useMemo(
    () =>
      cardReserves({
        accountBalances: entries.accountBalances,
        accounts: monthSetup.accounts,
        cardBalances: entries.cardBalances,
        cards: monthSetup.cards,
        ...(primaryAccountId !== undefined ? { primaryAccountId } : {}),
      }),
    [
      entries.accountBalances,
      entries.cardBalances,
      monthSetup.accounts,
      monthSetup.cards,
      primaryAccountId,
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
    accounts,
    /** The month's Bills, which Everyday holds (`heldPayments`, #1291). */
    bills,
    /** Each card's statement owed, on the Everyday account that pays it. */
    cardPayments: payments,
    /** Each card's pending charges, on the account that holds them. */
    cardReserves: reserves,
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
    /** The ledgers have loaded, and no money is in them or scheduled (#1359). */
    hasNoLedgers:
      counts?.ledgers.length === 0 && counts.scheduledDeposits === 0,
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
