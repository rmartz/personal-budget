import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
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
import { checkDataCompleteness } from "@/lib/reconciliation/data-completeness";
import { calculateInvestmentMargin } from "@/lib/reconciliation/investment-margin";
import {
  holdNearbyBills,
  nearbyClaims,
} from "@/lib/reconciliation/nearby-bills";
import { plannedTierTargets } from "@/lib/reconciliation/planned-tier-targets";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";
import type {
  ReconciliationInputs,
  ReconciliationOutcome,
} from "@/lib/reconciliation/reconciliation-types";
import {
  holdingsAfterRecorded,
  recordedSettlementsOf,
  tradesSinceCashEntered,
} from "@/lib/reconciliation/recorded-trade-cash";
import { distributeInvestmentSale } from "@/lib/reconciliation/sale-distribution";
import {
  scheduledAfterBuys,
  unallocatedAfterDeposits,
} from "@/lib/reconciliation/scheduled-deposits";
import {
  calculateLongTermMinimum,
  calculateTierTargets,
} from "@/lib/reconciliation/tier-targets";
import {
  calculateTierTransfers,
  type TierCurrentBalances,
} from "@/lib/reconciliation/tier-transfers";
import { toCents } from "@/lib/reconciliation/to-cents";

function sumTier(
  accounts: ReconciliationAccount[],
  accountBalances: Record<string, number | undefined>,
  tier: ReconciliationAccountTier,
): number {
  return accounts
    .filter((a) => a.tier === tier)
    .reduce((sum, a) => sum + (accountBalances[a.id] ?? 0), 0);
}

/**
 * What every change here must keep is in `docs/reconcile.md`.
 *
 * Runs a month's reconciliation from the entered balances and the Bills'
 * payments. Every Bill payment of the month (`countedBills`, #1291) counts in
 * Everyday's target until it counts as paid (#1352), and the ledgers'
 * figures count it as paid either way, so the two never keep the same dollar.
 * A held one still at its Bill's estimate is listed in `estimatedExpenseIds`.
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
  // An entered holding balance counts the trades of it recorded since
  // (#1210); an estimate already counts them (#1202).
  const enteredHoldings = holdingsAfterRecorded(
    inputs.holdingBalances,
    inputs.holdingEnteredAt ?? {},
    inputs.recordedTradesThisMonth ?? [],
  );
  // A holding with no balance entered counts at its estimate, if it has one.
  const estimatedHoldingIds = inputs.holdings
    .filter(
      ({ id }) =>
        inputs.holdingBalances[id] === undefined &&
        inputs.estimatedHoldingBalances?.[id] !== undefined,
    )
    .map(({ id }) => id);
  const holdingBalances: Record<string, number | undefined> = {
    ...enteredHoldings.balances,
    ...Object.fromEntries(
      estimatedHoldingIds.map((id) => [
        id,
        inputs.estimatedHoldingBalances?.[id],
      ]),
    ),
  };
  const estimatedHoldings =
    estimatedHoldingIds.length > 0 ? { estimatedHoldingIds } : {};
  const completeness = checkDataCompleteness({ accountBalances, accounts });
  const bills = countedBills(inputs);
  // One due before the month that has posted is off its Ledger's figures, so
  // it is held like the month's own (#1360).
  const held = heldPayments({
    payments: [
      ...bills.payments,
      ...bills.nearby.filter(({ isInLedgerFigures }) => isInLedgerFigures),
    ],
  });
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

  const cashBalances: TierCurrentBalances = {
    longTerm: sumTier(
      accounts,
      accountBalances,
      ReconciliationAccountTier.LongTerm,
    ),
    reserve: sumTier(
      accounts,
      accountBalances,
      ReconciliationAccountTier.Reserve,
    ),
    shortTerm: sumTier(
      accounts,
      accountBalances,
      ReconciliationAccountTier.ShortTerm,
    ),
  };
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
    ledgers: inputs.ledgers,
    nearby: bills.nearby,
    scheduledCash: inputs.scheduledCash,
    scheduledCashTotal:
      scheduled.scheduledDeposits - scheduled.scheduledToInvest,
  });
  const scheduledDeposits = toCents(
    scheduled.scheduledDeposits - nearby.fromScheduled,
  );
  // One ledger's overspending doesn't free up cash another holds. The
  // ledgers' cash already leaves out the month's Bill payments, which
  // Everyday holds (#1291) or the balances are already without (#1352).
  const ledgerCash = toCents(
    inputs.ledgers.reduce((sum, l) => sum + Math.max(0, l.cashBalance), 0) -
      nearby.fromLedgers,
  );
  const longTermMinimum = calculateLongTermMinimum(accounts, ledgerCash);
  // `spare` is the cash no Ledger holds, for what the nearby Bills' Ledgers
  // don't have yet.
  const expensesWith = (spare: number) => [
    ...held.map(billExpense),
    ...holdNearbyBills(nearby, spare).payments.map(billExpense),
    ...cardExpenses(inputs.cards, inputs.cardBalances),
  ];
  const targetsWith = (cash: number, spare = 0) =>
    calculateTierTargets({
      accounts,
      expenses: expensesWith(spare),
      longTermMinimum,
      totalCash: cash,
    });
  const gapWith = (cash: number) => {
    const { reserve, shortTerm } = targetsWith(cash);
    return calculateCashGap({
      availableCash: cash,
      longTermMinimum,
      reserveTarget: reserve,
      shortTermTarget: shortTerm,
    });
  };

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
  // What is left after the trade also covers the nearby Bills, down to $0.
  const spare = targetsWith(availableCash).longTerm - longTermMinimum;
  const nearbyHeld = holdNearbyBills(nearby, spare);
  const tierTargets = targetsWith(availableCash, spare);
  const cashGap = gapWith(availableCash);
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
        expenses: expensesWith(spare),
        // Worked out from every payment of the month, so what is paid
        // never moves it (#1352).
        ...(bills.primaryAccountId !== undefined && {
          inferredPrimaryAccountId: bills.primaryAccountId,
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
      ...(nearbyHeld.held.length > 0 && {
        nearbyBills: {
          held: nearbyHeld.held,
          stillToCome: nearbyHeld.stillToCome,
        },
      }),
      recommendedInvestment,
      ...(enteredHoldings.recorded.length > 0 && {
        recordedHoldingTrades: enteredHoldings.recorded,
      }),
      ...(recordedSettlements.length > 0 && { recordedSettlements }),
      ...unallocatedAfterDeposits({
        outsideLedgers: tierTargets.longTerm - longTermMinimum,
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
