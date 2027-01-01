import type { CalendarDay } from "@/lib/dates";
import {
  type InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import {
  estimateHoldingValues,
  monthEstimateWindow,
} from "@/lib/investment-trades/holding-estimate";
import { balanceEntryTimes } from "@/lib/reconciliation/balance-entry-times";
import {
  type CountedBills,
  countedBills,
} from "@/lib/reconciliation/counted-bills";
import { keptInvestments } from "@/lib/reconciliation/kept-investments";
import type {
  LedgerMonthFigures,
  MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import {
  countsOnEntryDay,
  oldestEntryDay,
} from "@/lib/reconciliation/ledgers-in-month";
import { setupForMonth } from "@/lib/reconciliation/month-setup";
import { withNetTraded } from "@/lib/reconciliation/net-traded";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";
import {
  type ReconciliationEntryValues,
  storedEntries,
} from "@/lib/reconciliation/stored-entries";
import {
  listHoldingValues,
  listInvestmentTrades,
} from "@/server/data/investment-trades";
import {
  getReconciliationPosture,
  listInvestmentAccounts,
} from "@/server/data/investments";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";
import {
  getReconciliationSetup,
  type ReconciliationSetup,
} from "@/server/data/reconciliation-setup";
import { getReconciliation } from "@/server/data/reconciliations";
import { getChosenPrimaryAccountId } from "@/server/data/user-settings";

/** A month's outcome and the figures it was worked out from. */
export interface DerivedMonth {
  /** There is at least one cash account to enter a balance for. */
  hasCashAccounts: boolean;
  holdings: InvestmentAccount[];
  /**
   * The month's stored inputs, and its `closed` snapshot once it has closed;
   * absent if none have been entered.
   */
  inputs: Reconciliation | undefined;
  ledgerFigures: LedgerMonthFigures[];
  outcome: ReconciliationOutcome;
  posture: Posture;
  /** Ledger deposits `ledgerFigures` doesn't count yet (#1359). */
  scheduledDeposits?: number;
  /**
   * The trade the month would recommend under each posture: to buy (+) or to
   * sell (−). Absent while the month has no recommendation, and once it has
   * closed.
   */
  tradeByPosture?: Record<Posture, number>;
}

/** A month worked out live, with the setup it was worked out from. */
export interface LiveMonth extends DerivedMonth {
  /** The month's Bill payments, on the accounts that hold them (#1291). */
  bills: CountedBills;
  /**
   * The values the outcome counted: the stored inputs, with what was already
   * traded taken from the month's recorded trades once it has one.
   */
  entries: ReconciliationEntryValues;
  /**
   * What each holding with an entered value to start from is estimated at
   * (#1080); one with no balance entered counts at it.
   */
  holdingEstimates: Record<string, number>;
  setup: ReconciliationSetup;
}

/**
 * Works out a month (a validated `YYYY-MM` and its bounds) from the inputs
 * stored for it and today's setup: cash accounts, cards, holdings, posture and
 * the ledgers' figures for the month, Bill payments included. What was added in
 * a later month with nothing entered for this one is left out
 * (`setupForMonth`). It runs the same `calculateReconciliation` that /reconcile
 * runs in the browser over the same inputs, so both show the same result,
 * except that /reconcile gives none while a holding can't be read (#926 covers
 * this path). Nothing is stored: a change to an input or to the setup shows at
 * once.
 *
 * It works the month out under every posture, not only the chosen one, so
 * the posture picker can show what each would recommend. Each runs the whole
 * engine from the exact entries, so a posture's preview is the very trade it
 * recommends once chosen, to the cent.
 *
 * This is the month as it stands today, whether or not it has closed: read a
 * month through `deriveMonth`, which keeps a closed one as it closed. The
 * ledgers' figures count the month's Bill payments, held or paid (#1291), and
 * the other transactions dated by `postedThrough`: the browser's today for a
 * read it asked for, the server's (UTC−12) when a month closes (#1157). A
 * deposit dated after the balances stays scheduled instead, until they are
 * newer (`countsOnEntryDay`, #1359).
 */
export async function deriveLiveMonth(
  uid: string,
  month: string,
  bounds: MonthBounds,
  postedThrough: CalendarDay,
): Promise<LiveMonth> {
  const [
    allHoldings,
    chosenPrimaryAccountId,
    ledgersInMonth,
    posture,
    todaysSetup,
    stored,
    trades,
    values,
  ] = await Promise.all([
    listInvestmentAccounts(uid),
    getChosenPrimaryAccountId(uid),
    getMonthLedgerFigures(uid, bounds, postedThrough),
    getReconciliationPosture(uid),
    getReconciliationSetup(uid),
    getReconciliation(uid, month),
    listInvestmentTrades(uid),
    listHoldingValues(uid),
  ]);
  const entries = withNetTraded(
    storedEntries(stored),
    month,
    trades,
    balanceEntryTimes(stored),
  );
  const { holdings, ...setup } = setupForMonth(
    month,
    { ...todaysSetup, holdings: allHoldings },
    entries,
  );
  // A holding with no balance entered counts at its last entered value plus
  // the trades since, up to the day the ledgers' figures count through.
  const holdingEstimates = Object.fromEntries(
    Object.entries(
      estimateHoldingValues(
        holdings.map(({ id }) => id),
        values,
        trades,
        monthEstimateWindow(month, postedThrough),
      ),
    ).map(([id, { amount }]) => [id, amount]),
  );
  // A deposit dated after the balances stays scheduled until they are newer
  // (#1359).
  const counts = countsOnEntryDay(
    ledgersInMonth,
    oldestEntryDay({ ...entries, accounts: setup.accounts }),
  );
  const shared = {
    ...setup,
    ...entries,
    ...(chosenPrimaryAccountId !== undefined ? { chosenPrimaryAccountId } : {}),
    billPayments: ledgersInMonth.billPayments,
  };
  const outcomeUnder = (p: Posture) =>
    calculateReconciliation({
      ...shared,
      estimatedHoldingBalances: holdingEstimates,
      holdings,
      ...counts,
      keptInvestments: keptInvestments({
        holdingIds: allHoldings.map(({ id }) => id),
        ledgerMonths: counts.earlierMonths,
        month,
        pastMonths: ledgersInMonth.pastMonths,
        postedThrough,
        posture: p,
        trades,
        values,
      }),
      posture: p,
    });
  const outcomes: Record<Posture, ReconciliationOutcome> = {
    [Posture.Aggressive]: outcomeUnder(Posture.Aggressive),
    [Posture.Balanced]: outcomeUnder(Posture.Balanced),
    [Posture.Conservative]: outcomeUnder(Posture.Conservative),
  };
  const { result } = outcomes[posture];
  const aggressive = outcomes[Posture.Aggressive].result;
  const balanced = outcomes[Posture.Balanced].result;
  const conservative = outcomes[Posture.Conservative].result;
  return {
    bills: countedBills(shared),
    entries,
    hasCashAccounts: setup.accounts.length > 0,
    holdingEstimates,
    holdings,
    inputs: stored,
    ledgerFigures: counts.ledgers,
    outcome: outcomes[posture],
    posture,
    // As Reconcile shows it, once there is a result.
    scheduledDeposits:
      result === undefined
        ? counts.scheduledDeposits
        : result.scheduledDeposits?.amount,
    setup,
    ...(aggressive && balanced && conservative
      ? {
          tradeByPosture: {
            [Posture.Aggressive]: aggressive.recommendedInvestment,
            [Posture.Balanced]: balanced.recommendedInvestment,
            [Posture.Conservative]: conservative.recommendedInvestment,
          },
        }
      : {}),
  };
}
