import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

// The account types' names, as the Accounts page shows them.
const { tierLabels } = ACCOUNTS_PAGE_COPY;

export const RECONCILE_RESULTS_VIEW_COPY = {
  afterLedgerCash: "Left after Ledger cash",
  allocationsHeading: "Buy by holding",
  alreadyHeld: ({ amount }: { amount: string }) =>
    `${amount} of what your Ledgers ask to buy is already held.`,
  alreadyHeldHint:
    "Investments kept when cash covered an earlier sale take the place of this buy.",
  alreadyHeldStep: "Already held",
  alreadyHeldUnsure: ({ amount }: { amount: string }) =>
    `Up to ${amount} of what your Ledgers ask to buy may already be held. Enter every Holding's balance to count it.`,
  alreadyHeldUnsureClosed: ({ amount }: { amount: string }) =>
    `Up to ${amount} of what your Ledgers asked to buy may already have been held.`,
  alreadyInCashHint:
    "Your Holdings are behind your Ledgers so this much of the sale is already in cash.",
  alreadyInCashStep: "Already in cash",
  alreadyInvestedHint: "Your recorded buys this month, less sales.",
  alreadyInvestedStep: "Already invested this month",
  alreadySoldHint: "Your recorded sales this month, less buys.",
  alreadySoldStep: "Already sold this month",
  /** One account's part of a buy (#1186), a sentence each. */
  beyondFreeCashStep: "Beyond your free cash",
  beyondFreeCashStepHint:
    "A buy can't spend more than the cash left after Bills, credit cards, Reserves and Ledger cash.",
  beyondUnallocatedCashStep: "Beyond your unallocated cash",
  beyondUnallocatedCashStepHint:
    "A buy can't spend cash scheduled for Ledgers.",
  bills: "Bills",
  /** One row for both, in a closed month that can't tell them apart. */
  billsAndCards: "Bills and credit cards",
  billsAndCardsHint:
    "Bills Everyday still holds plus card statements and card charges not yet billed.",
  billsHint: "Bills Everyday still holds.",
  buyFromAccountHint: {
    afterTransfers: ({
      account,
      amount,
    }: {
      account: string;
      amount: string;
    }) =>
      `${amount} comes out of ${account}. Make the transfers into it first.`,
    covered: ({ account, amount }: { account: string; amount: string }) =>
      `${amount} comes out of ${account}.`,
    short: ({ account, amount }: { account: string; amount: string }) =>
      `${amount} comes out of ${account}. It won't have enough.`,
    shortAfterTransfers: ({
      account,
      amount,
    }: {
      account: string;
      amount: string;
    }) =>
      `${amount} comes out of ${account}. It won't have enough even after the transfers.`,
  },
  buyHint: {
    afterTransfers: (amount: string) =>
      `Invest ${amount} from Long-term cash after the transfers below. Targets are after the buy.`,
    covered: (amount: string) =>
      `Invest ${amount} from Long-term cash. Targets are after the buy.`,
    short: (amount: string) =>
      `Invest ${amount} from Long-term cash. It won't have enough.`,
    shortAfterTransfers: (amount: string) =>
      `Invest ${amount} from Long-term cash. It won't have enough even after the transfers below.`,
  },
  /** Closes the buy's sentences by account. */
  buyTargetsNote: "Targets are after the buy.",
  cappedByHoldings: ({ amount }: { amount: string }) =>
    `Capped at the Holdings' ${amount} worth.`,
  cappedByHoldingsAfterShortfall: ({
    amount,
    shortfall,
  }: {
    amount: string;
    shortfall: string;
  }) =>
    `Set by the ${shortfall} cash shortfall and capped at the Holdings' ${amount} worth.`,
  cashBreakdown: "How the cash adds up",
  cashGap: "Cash gap",
  cashGapHint: ({ amount }: { amount: string }) =>
    `Your Accounts are ${amount} short of Bills, credit cards, Reserves and Ledger cash.`,
  cashHeading: "Cash",
  cashInAccounts: "Cash in accounts",
  cashInAccountsHint: "The Account balances entered on this page.",
  cashShortfallStep: "Cash shortfall",
  cashShortfallStepHint:
    "What cash is short of Bills, credit cards, Reserves and Ledger cash before any trade.",
  coveredByCash: ({ amount }: { amount: string }) =>
    `Cash covers ${amount} of what your Ledgers ask to sell.`,
  coveredByCashHint:
    "Cash nothing else needs pays for this part. Any gain you sell counts as cash.",
  coveredByCashStep: "Covered by cash",
  creditCards: "Credit cards",
  creditCardsHint: "Card statements plus charges not yet billed.",
  deletedHolding: "Deleted holding",
  estimatedExpenses: (count: number) =>
    `Includes ${String(count)} estimated ${count === 1 ? "Bill" : "Bills"}`,
  expensesAndReserves: "Bills, credit cards and Reserves",
  expensesAndReservesHint:
    "The Everyday and Savings targets plus Long-term Reserves.",
  freeCash: "Free cash",
  freeCashHint:
    "Cash in Accounts after any trade, less Bills, credit cards and Reserves.",
  fromInvestments: "From investments",
  fromInvestmentsHint: "The month's sale.",
  gapHint: ({ amount }: { amount: string }) =>
    `Targets are lowered by the ${amount} gap. Move money in or lower a Reserve to close it.`,
  heading: "Recommendation",
  holdingsWorthStep: "Holdings are worth",
  holdingsWorthStepHint:
    "A sale can't raise more than this, so it's the lesser of the two.",
  investedInLedgers: "Invested in ledgers",
  investedInLedgersHint:
    "What your Ledgers held invested at the start of the month.",
  investmentMargin: "Investment margin",
  investmentMarginHint:
    "How far your Holdings are above or below what your Ledgers have invested.",
  investmentsHeading: "Investments",
  investmentValue: "Investment value",
  investmentValueHint: "The Holding balances entered on this page.",
  kept: ({ amount }: { amount: string }) =>
    `${amount} of your Investments stays invested because cash covered an earlier sale.`,
  ledgerCash: "Ledger cash",
  ledgerCashHint: "Your Ledgers' cash after the month's Bills.",
  ledgerTradesHint: "Every Ledger's trades this month added together.",
  ledgerTradesStep: "Total ledger trades",
  longTerm: tierLabels[ReconciliationAccountTier.LongTerm],
  marginBreakdown: "How the margin adds up",
  neededSaleStep: "Needed sale",
  neededSaleStepHint:
    "The sale the steps above call for, before the Holdings' worth.",
  noCashAfterDeposits: "All the cash left is scheduled for Ledgers.",
  noFreeCash: "No cash is free for a buy this month.",
  noHoldingsToSell: "There are no holdings to sell.",
  /** Below the card's figures, when the accounts can't cover every deposit. */
  notCovered: ({ amount }: { amount: string }) =>
    `${amount} of the scheduled deposits isn't covered by your cash.`,
  notInLedger: "Not yet in a Ledger",
  notInLedgerHint:
    "Cash left after Bills, credit cards, Reserves, Ledger cash and any trade.",
  notInvested: "Ledger money not invested",
  notInvestedHint:
    "Cash your Ledgers count as invested. A market drop or a buy not made can cause it.",
  noTrade: "No trade this month",
  noTradeAfterRecorded: "No further trades needed",
  noTradeAfterRecordedHint:
    "The trades you recorded this month cover the recommendation.",
  plannedDroppedStep: "Planned trade not made",
  plannedDroppedStepHint:
    "Cash is short, so covering the shortfall takes the planned trade's place.",
  plannedTrade: "Planned trade",
  plannedTradeHint: "The steps above added together, before any limit.",
  /** An amount added in the cash rows. */
  plusAmount: ({ amount }: { amount: string }) => `+${amount}`,
  posture: "Posture",
  postureHint: "Set on the Investments page.",
  postureLabels: {
    [Posture.Aggressive]: "Aggressive",
    [Posture.Balanced]: "Balanced",
    [Posture.Conservative]: "Conservative",
  },
  postureStep: ({ posture }: { posture: string }) => `${posture} posture`,
  postureStepHint: "What your posture does with the margin.",
  /**
   * A recorded trade's cash the entered balance doesn't include yet (#1210):
   * the figures count the account after it.
   */
  recordedIntoAccountHint: {
    buy: ({ account, amount }: { account: string; amount: string }) =>
      `Less the ${amount} bought after ${account}'s balance was entered.`,
    sell: ({ account, amount }: { account: string; amount: string }) =>
      `Plus the ${amount} sold after ${account}'s balance was entered.`,
  },
  /**
   * A recorded trade the entered holding balance doesn't include yet
   * (#1210): the figures count the holding after it.
   */
  recordedIntoHoldingHint: {
    buy: ({ amount, holding }: { amount: string; holding: string }) =>
      `Plus the ${amount} bought after ${holding}'s balance was entered.`,
    sell: ({ amount, holding }: { amount: string; holding: string }) =>
      `Less the ${amount} sold after ${holding}'s balance was entered.`,
  },
  reserve: tierLabels[ReconciliationAccountTier.Reserve],
  reserves: "Reserves",
  reservesHint: "Set for each Account on the Accounts page.",
  salesHeading: "Sell by holding",
  scheduledForLedgers: "Scheduled for Ledgers",
  scheduledForLedgersHint:
    "Deposits dated after your oldest balance. They count once newer balances are entered.",
  sellHint: {
    beforeTransfers: (amount: string) =>
      `Sell ${amount} into Long-term cash before the transfers below. Targets are after the sale.`,
    inAnyOrder: (amount: string) =>
      `Sell ${amount} into Long-term cash. Targets are after the sale.`,
  },
  /** The sale's note when the month names the account it goes into. */
  sellIntoAccountHint: {
    beforeTransfers: ({
      account,
      amount,
    }: {
      account: string;
      amount: string;
    }) =>
      `Sell ${amount} into ${account} before the transfers below. Targets are after the sale.`,
    inAnyOrder: ({ account, amount }: { account: string; amount: string }) =>
      `Sell ${amount} into ${account}. Targets are after the sale.`,
  },
  /** One account's part of a sale split over several (#1193). */
  sellIntoAccountPart: ({
    account,
    amount,
  }: {
    account: string;
    amount: string;
  }) => `${amount} goes into ${account}.`,
  /** Below a sale of every Holding that a cash shortfall set (#1213). */
  sellsEveryHolding: ({
    amount,
    stillShort,
  }: {
    amount: string;
    stillShort: string;
  }) =>
    `Cash is ${amount} short of Bills, credit cards, Reserves and Ledger cash, so this sells every Holding. Cash is still ${stillShort} short.`,
  /** Closes a sale split over several accounts (#1193). */
  sellSplitNote: {
    beforeTransfers:
      "Sell before the transfers below. Targets are after the sale.",
    inAnyOrder: "Targets are after the sale.",
  },
  setByCashShortfall: ({ amount }: { amount: string }) =>
    `Cash is ${amount} short of Bills, credit cards, Reserves and Ledger cash.`,
  setByFreeCash: ({ amount }: { amount: string }) =>
    `Set by the ${amount} of free cash.`,
  setByUnallocatedCash: ({ amount }: { amount: string }) =>
    `Set by the ${amount} not scheduled for Ledgers.`,
  shortTerm: tierLabels[ReconciliationAccountTier.ShortTerm],
  tierTargetsHeading: "Cash tiers",
  toInvest: "To invest",
  toInvestments: "To investments",
  toInvestmentsHint: "The month's buy.",
  toSell: "To sell",
  tradeBreakdown: "How the trade adds up",
  tradeBuy: ({ amount }: { amount: string }) => `Buy ${amount}`,
  tradeLeftHint:
    "What's left to trade after the trades you recorded this month.",
  tradeOutcomeHint: "The planned trade, with nothing holding it back.",
  tradeSell: ({ amount }: { amount: string }) => `Sell ${amount}`,
  tradeThisMonth: "Trade this month",
  tradeThisMonthHint: "Set by your Ledgers, Posture and cash.",
  transfersHeading: "Transfers",
  unallocatedCash: "Unallocated cash",
  unallocatedCashHint: "Account cash no Ledger holds or has scheduled.",
  workedFigures: "Worked figures",
} as const;
