import { calculateAccountPlan } from "@/lib/reconciliation/account-plan";
import { distributeInvestmentAllocation } from "@/lib/reconciliation/allocation-distribution";
import {
  cardExpenses,
  missingCardIds,
} from "@/lib/reconciliation/card-expenses";
import { calculateCashGap } from "@/lib/reconciliation/cash-gap";
import {
  billExpense,
  countedBills,
  heldPayments,
} from "@/lib/reconciliation/counted-bills";
import { countedHoldings } from "@/lib/reconciliation/counted-holdings";
import { checkDataCompleteness } from "@/lib/reconciliation/data-completeness";
import { inferredPrimaryId } from "@/lib/reconciliation/inferred-primary";
import { calculateInvestmentMargin } from "@/lib/reconciliation/investment-margin";
import {
  coveredExpenses,
  holdNearbyBills,
  leaveInLedgers,
  nearbyBillsResult,
  nearbyClaims,
} from "@/lib/reconciliation/nearby-bills";
import { plannedTierTargets } from "@/lib/reconciliation/planned-tier-targets";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";
import type {
  ReconciliationInputs,
  ReconciliationOutcome,
} from "@/lib/reconciliation/reconciliation-types";
import {
  recordedSettlementsOf,
  tradesSinceCashEntered,
} from "@/lib/reconciliation/recorded-trade-cash";
import { distributeInvestmentSale } from "@/lib/reconciliation/sale-distribution";
import {
  scheduledAfterBuys,
  unallocatedAfterDeposits,
} from "@/lib/reconciliation/scheduled-deposits";
import { tierCashBalances } from "@/lib/reconciliation/tier-cash-balances";
import {
  calculateLongTermMinimum,
  calculateTierTargets,
} from "@/lib/reconciliation/tier-targets";
import { calculateTierTransfers } from "@/lib/reconciliation/tier-transfers";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * What every change here must keep is in `docs/reconcile.md`.
 *
 * Runs a month's reconciliation from the entered balances and the Bills'
 * payments. Every Bill payment of the month (`countedBills`, #1291) counts in
 * Everyday's target while it is held (`heldPayments`), and the ledgers'
 * figures count it as paid either way, so the two never keep the same dollar.
 * A held one still at its Bill's estimate is listed in `estimatedExpenseIds`.
 * Those due just outside the month are held too (#1360). What its Ledger covered
 * of one due before the month counts like the month's own Bills
 * (`coveredExpenses`). The rest is held as far as the cash goes, and adds to no
 * sale or gap while it is held (`nearbyClaims`). Once its money has left the
 * balances, only what no unallocated cash covered is short.
 *
 * The investment margin compares the holdings' actual balances, less this
 * month's contributions, with the ledgers' investment portions at the month's
 * start (month-end portion minus the month's target), so it reflects market
 * movement rather than this month's activity. The cash gap before any trade is
 * worked out next, because `recommendTrade` never lets a trade leave cash short
 * of it, under any posture. A recommended buy leaves cash (a sell adds to it)
 * before the remaining cash is split into tier targets, and any gap left after
 * the trade is in the result.
 */
export function calculateReconciliation(
  inputs: ReconciliationInputs,
): ReconciliationOutcome {
  const { accountBalances, accounts, alreadyInvestedThisMonth } = inputs;
  const { enteredHoldings, estimatedHoldings, holdingBalances } =
    countedHoldings(inputs);
  const completeness = checkDataCompleteness({ accountBalances, accounts });
  const bills = countedBills({ ...inputs, earlyBills: inputs.earlyBills });
  const held = heldPayments(bills);
  const estimatedExpenseIds = heldPayments({
    payments: [...bills.payments, ...bills.nearby],
  })
    .filter(({ estimated }) => estimated)
    .map(({ id }) => id);
  const missingHoldingIds = inputs.holdings
    .filter((h) => holdingBalances[h.id] === undefined)
    .map((h) => h.id);
  const missingCards = missingCardIds(inputs.cards, inputs.cardBalances);
  const holdingsNeeded =
    inputs.holdings.length === 0 &&
    inputs.ledgers.some(
      (l) =>
        toCents(l.investmentBalance) !== 0 ||
        toCents(l.monthlyInvestmentTarget) !== 0,
    );
  if (
    accounts.length === 0 ||
    holdingsNeeded ||
    !completeness.isComplete ||
    missingCards.length > 0 ||
    missingHoldingIds.length > 0
  ) {
    return {
      completeness,
      estimatedExpenseIds,
      ...estimatedHoldings,
      holdingsNeeded,
      missingCardIds: missingCards,
      missingHoldingIds,
      result: undefined,
    };
  }

  const grossInvestmentTarget = inputs.ledgers.reduce(
    (sum, l) => sum + l.monthlyInvestmentTarget,
    0,
  );
  const holdingsTotal = inputs.holdings.reduce(
    (sum, h) => sum + (holdingBalances[h.id] ?? 0),
    0,
  );
  const ledgerInvestedTotal = inputs.ledgers.reduce(
    (sum, l) => sum + l.investmentBalance - l.monthlyInvestmentTarget,
    0,
  );
  const { margin } = calculateInvestmentMargin({
    accountSnapshots: inputs.holdings.map((h) => ({
      accountId: h.id,
      balance: holdingBalances[h.id] ?? 0,
    })),
    ledgerInvestmentPortions: inputs.ledgers.map((l) => ({
      investmentBalance: l.investmentBalance - l.monthlyInvestmentTarget,
      ledgerId: l.ledgerId,
    })),
  });
  const investmentMargin = margin - alreadyInvestedThisMonth;

  const cashBalances = tierCashBalances(accounts, accountBalances);
  const totalCash =
    cashBalances.longTerm + cashBalances.reserve + cashBalances.shortTerm;
  // Trades recorded since the balances were entered have already moved cash
  // (#1210): a buy took it and a sale added to it. The month's plan counts
  // from the cash after them, so a trade already made isn't recommended again.
  const recordedSettlements = recordedSettlementsOf(
    accounts,
    tradesSinceCashEntered({
      accountBalances,
      accounts,
      cashEnteredAt: inputs.cashEnteredAt ?? {},
      trades: inputs.recordedTradesThisMonth ?? [],
    }),
  );
  const recordedTrades = toCents(
    recordedSettlements.reduce((sum, { amount }) => sum + amount, 0),
  );
  const cashAfterRecorded = totalCash - recordedTrades;
  const scheduled = scheduledAfterBuys({
    alreadyInvestedThisMonth,
    holdingsTotal,
    ledgerInvested: ledgerInvestedTotal + grossInvestmentTarget,
    ledgerTarget: grossInvestmentTarget,
    scheduledDeposits: inputs.scheduledDeposits,
    scheduledToInvest: inputs.scheduledToInvest,
  });
  // The Bills due just outside the month (#1360): what their Ledgers hold for
  // them moves to Everyday, which changes no total.
  const nearby = nearbyClaims({
    ...(inputs.earlyBills && { earlyBills: inputs.earlyBills }),
    ledgers: inputs.ledgers,
    nearby: bills.nearby,
    scheduledCash: inputs.scheduledCash,
    scheduledCashTotal:
      scheduled.scheduledDeposits - scheduled.scheduledToInvest,
  });
  const scheduledDeposits = toCents(
    scheduled.scheduledDeposits - nearby.fromScheduled,
  );
  // One ledger's overspending doesn't free up cash another holds. The ledgers'
  // cash already leaves out the month's Bill payments, which Everyday holds
  // (#1291) or the balances are already without (#1352).
  const ledgerCashBefore = toCents(
    inputs.ledgers.reduce((sum, l) => sum + Math.max(0, l.cashBalance), 0) -
      nearby.paidFromLedgers,
  );
  const longTermMinimum = calculateLongTermMinimum(accounts, ledgerCashBefore);
  // The early Bills their Ledgers covered count like the month's own. Holding
  // the rest of the nearby ones changes no total, so the trade and the gap are
  // worked out without them.
  const early = coveredExpenses(nearby);
  const monthExpenses = [
    ...held.map(billExpense),
    ...cardExpenses(inputs.cards, inputs.cardBalances),
  ];
  const ownExpenses = [...monthExpenses, ...early];
  const targetsWith = (cash: number) =>
    calculateTierTargets({
      accounts,
      expenses: ownExpenses,
      longTermMinimum,
      totalCash: cash,
    });

  const before = targetsWith(cashAfterRecorded);
  const trade = recommendTrade({
    alreadyInvestedThisMonth,
    // What is left once every target and the long-term minimum are met;
    // negative when cash falls short of them.
    freeCash:
      cashAfterRecorded - before.shortTerm - before.reserve - longTermMinimum,
    invested: holdingsTotal,
    ledgerTarget: inputs.ledgers.length > 0 ? grossInvestmentTarget : undefined,
    margin: investmentMargin,
    nearbyBills: nearby.missing,
    posture: inputs.posture,
    scheduledDeposits,
    scheduledToInvest: scheduled.scheduledToInvest,
    ...(inputs.soldThisMonth !== undefined && {
      soldThisMonth: inputs.soldThisMonth,
    }),
  });
  const recommendedInvestment = trade.amount;
  const availableCash = cashAfterRecorded - recommendedInvestment;
  const own = targetsWith(availableCash);
  const cashGap = calculateCashGap({
    availableCash,
    longTermMinimum,
    reserveTarget: own.reserve,
    shortTermTarget: own.shortTerm,
  });
  // A gap comes out of the Ledgers' cash before Reserves, so what the rest of
  // that cash can't cover comes out of what they hold for the nearby Bills.
  const claims = leaveInLedgers(
    nearby,
    cashGap - (longTermMinimum - nearby.fromLedgers),
  );
  const ledgerCash = toCents(ledgerCashBefore - claims.fromLedgers);
  // What is left after the trade also covers the nearby Bills, down to $0.
  const spare = own.longTerm - longTermMinimum;
  const nearbyHeld = holdNearbyBills(claims, spare);
  const earlyTotal = early.reduce((sum, { amount }) => sum + amount, 0);
  const heldNearby = nearbyHeld.reduce((sum, { amount }) => sum + amount, 0);
  const tierTargets = {
    longTerm: toCents(own.longTerm - heldNearby),
    reserve: own.reserve,
    shortTerm: toCents(own.shortTerm + heldNearby),
  };
  // The targets to plan around: lowered by any gap, so they add up to the cash
  // there is. The stored targets stay full.
  const plannedTargets = plannedTierTargets({ cashGap, tierTargets });
  const holdingAllocations =
    recommendedInvestment > 0
      ? distributeInvestmentAllocation(
          inputs.holdings.map((h) => ({
            accountId: h.id,
            currentBalance: holdingBalances[h.id] ?? 0,
            targetPercent: h.targetPercent,
          })),
          recommendedInvestment,
        )
      : [];
  // A sale splits across the holdings above their ideal (#1193).
  const holdingSales =
    recommendedInvestment < 0
      ? distributeInvestmentSale(
          inputs.holdings.map((h) => ({
            accountId: h.id,
            currentBalance: holdingBalances[h.id] ?? 0,
            targetPercent: h.targetPercent,
          })),
          -recommendedInvestment,
        )
      : undefined;
  const settlementOf = (holdingId: string) =>
    inputs.holdings.find((h) => h.id === holdingId)?.settlementAccountId;

  return {
    completeness,
    estimatedExpenseIds,
    ...estimatedHoldings,
    holdingsNeeded,
    missingCardIds: missingCards,
    missingHoldingIds,
    result: {
      ...calculateAccountPlan({
        accountBalances,
        accounts,
        chosenPrimaryAccountId: inputs.chosenPrimaryAccountId,
        expenses: [...ownExpenses, ...nearbyHeld.map(billExpense)],
        inferredPrimaryAccountId: inferredPrimaryId({
          accountBalances,
          accounts,
          everydayPrimaryId: bills.primaryAccountId,
          expenses: monthExpenses,
          tierTargets: {
            longTerm: toCents(own.longTerm + earlyTotal),
            reserve: own.reserve,
            shortTerm: toCents(own.shortTerm - earlyTotal),
          },
        }),
        plannedTargets,
        recommendedInvestment,
        recordedTradeShares: recordedSettlements.map(
          ({ accountId, amount }) => ({
            amount,
            settlementAccountId: accountId,
          }),
        ),
        tierTargets,
        // Each holding's part of a buy comes out of its own account (#1186),
        // and its part of a sale goes into it (#1193).
        tradeShares: [
          ...holdingAllocations.map(({ accountId, allocatedAmount }) => ({
            amount: allocatedAmount,
            settlementAccountId: settlementOf(accountId),
          })),
          ...(holdingSales ?? []).map(({ accountId, allocatedAmount }) => ({
            amount: -allocatedAmount,
            settlementAccountId: settlementOf(accountId),
          })),
        ],
      }),
      cashBalances,
      cashGap,
      grossInvestmentTarget,
      holdingAllocations,
      ...(holdingSales && { holdingSales }),
      holdingsTotal,
      investmentMargin,
      ledgerCash,
      ledgerInvestedTotal,
      ...(nearbyHeld.length > 0 && {
        nearbyBills: nearbyBillsResult({
          held: nearbyHeld,
          holdingsWorth: holdingsTotal + recommendedInvestment,
          ledgers: inputs.ledgers,
          nearby: claims,
        }),
      }),
      recommendedInvestment,
      ...(enteredHoldings.recorded.length > 0 && {
        recordedHoldingTrades: enteredHoldings.recorded,
      }),
      ...(recordedSettlements.length > 0 && { recordedSettlements }),
      ...unallocatedAfterDeposits({
        notInvested: trade.notInvested,
        outsideLedgers:
          tierTargets.longTerm - calculateLongTermMinimum(accounts, ledgerCash),
        scheduledDeposits,
      }),
      tierTargets,
      tierTransfers: calculateTierTransfers({
        currentBalances: cashBalances,
        // The recorded trades' cash moves with the recommended trade's.
        recommendedInvestment: recommendedInvestment + recordedTrades,
        targets: plannedTargets,
      }),
      trade,
    },
  };
}
