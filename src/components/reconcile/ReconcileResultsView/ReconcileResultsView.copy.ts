import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

// The account types' names, as the Accounts page shows them.
const { tierLabels } = ACCOUNTS_PAGE_COPY;

export const RECONCILE_RESULTS_VIEW_COPY = {
  allocationsHeading: "Buy by holding",
  alreadyInvestedHint:
    "What your recorded trades bought this month, less what they sold, or what you entered before trades were recorded.",
  alreadyInvestedStep: "Already invested this month",
  alreadySoldHint:
    "What your recorded trades sold this month, less what they bought. It counts as money you moved, not a market loss.",
  alreadySoldStep: "Already sold this month",
  /** One account's part of a buy (#1186), a sentence each. */
  buyFromAccountHint: {
    afterTransfers: ({
      account,
      amount,
    }: {
      account: string;
      amount: string;
    }) =>
      `${amount} comes out of ${account}, so make the transfers into it first.`,
    covered: ({ account, amount }: { account: string; amount: string }) =>
      `${amount} comes out of ${account}.`,
    short: ({ account, amount }: { account: string; amount: string }) =>
      `${amount} comes out of ${account}, but there won't be enough there to cover it.`,
    shortAfterTransfers: ({
      account,
      amount,
    }: {
      account: string;
      amount: string;
    }) =>
      `${amount} comes out of ${account}, but there won't be enough there to cover it, even after the transfers into it.`,
  },
  buyHint: {
    afterTransfers: (amount: string) =>
      `The ${amount} to invest comes out of Long-term cash, so make the transfers below first. The targets are for after you invest it.`,
    covered: (amount: string) =>
      `The ${amount} to invest comes out of Long-term cash. The targets are for after you invest it.`,
    short: (amount: string) =>
      `The ${amount} to invest comes out of Long-term cash, but there won't be enough there to cover it. The targets are for after you invest it.`,
    shortAfterTransfers: (amount: string) =>
      `The ${amount} to invest comes out of Long-term cash, but there won't be enough there to cover it, even after the transfers below. The targets are for after you invest it.`,
  },
  /** Closes the buy's sentences by account. */
  buyTargetsNote: "The targets are for after you invest it.",
  cappedByHoldings: ({ amount }: { amount: string }) =>
    `Capped at the holdings' ${amount} worth: no sale can raise more than they are worth.`,
  cappedByHoldingsAfterShortfall: ({
    amount,
    shortfall,
  }: {
    amount: string;
    shortfall: string;
  }) =>
    `Set by the ${shortfall} cash shortfall, then capped at the holdings' ${amount} worth: no sale can raise more than they are worth.`,
  cashBreakdown: "How the cash adds up",
  cashGap: "Cash gap",
  cashGapHint: ({ amount }: { amount: string }) =>
    `Your ledgers hold ${amount} more cash than your accounts have free after expenses and reserves.`,
  cashHeading: "Cash",
  cashInAccounts: "Cash in accounts",
  cashInAccountsHint:
    "The balances you entered on this page for your Everyday, Savings and Long-term accounts.",
  deletedHolding: "Deleted holding",
  estimatedExpenses: (count: number) =>
    `Includes ${String(count)} estimated ${count === 1 ? "expense" : "expenses"}`,
  expenses: "Expenses",
  expensesAndReserves: "Expenses and reserves",
  expensesAndReservesHint:
    "The Everyday and Savings targets (their accounts' reserves plus expenses and card charges) and the Long-term accounts' reserves. The Cash tiers table below shows the Everyday and Savings targets, lowered by any cash gap.",
  expensesHint:
    "The expenses and card statements Everyday pays this month, plus the card charges not yet on a statement that Savings holds.",
  freeCash: "Free cash",
  freeCashHint:
    "Cash in accounts, after any trade, less expenses and reserves.",
  fromInvestments: "From investments",
  fromInvestmentsHint: "The month's sale, which adds to your cash.",
  gapHint: ({ amount }: { amount: string }) =>
    `Targets are lowered by the ${amount} cash gap, from Long-term first.`,
  heading: "Recommendation",
  investedInLedgers: "Invested in ledgers",
  investedInLedgersHint:
    "What the ledgers held invested at the start of the month, before this month's trades.",
  investmentMargin: "Investment margin",
  investmentMarginHint:
    "Investment value less what your ledgers held invested and what you invested this month: how far the market has moved your holdings.",
  investmentsHeading: "Investments",
  investmentValue: "Investment value",
  investmentValueHint: "The holdings' worth you entered on this page.",
  ledgerCash: "Ledger cash",
  ledgerCashHint:
    "The cash your ledgers hold now, as their pages show it. An overspent ledger counts as none.",
  ledgerTradesHint:
    "Every ledger's trades this month added together: a positive amount invests, a negative one sells.",
  ledgerTradesStep: "Total ledger trades",
  longTerm: tierLabels[ReconciliationAccountTier.LongTerm],
  marginBreakdown: "How the margin adds up",
  /** An amount taken away in the cash rows. */
  noFreeCash:
    "No cash is free for a buy this month: a trade never leaves cash short.",
  noHoldingsToSell: "There are no holdings to sell.",
  noTrade: "No trade this month",
  noTradeAfterRecorded: "No further trades needed",
  noTradeAfterRecordedHint:
    "The trades you recorded this month cover the recommendation.",
  /** An amount added in the cash rows. */
  plannedTrade: "Planned trade",
  plannedTradeHint: "The steps above added together, before any limit.",
  plusAmount: ({ amount }: { amount: string }) => `+${amount}`,
  posture: "Posture",
  postureHint:
    "The posture this trade was worked out under, set on the Investments page.",
  postureLabels: {
    [Posture.Aggressive]: "Aggressive",
    [Posture.Balanced]: "Balanced",
    [Posture.Conservative]: "Conservative",
  },
  postureStep: ({ posture }: { posture: string }) => `${posture} posture`,
  postureStepHint:
    "What your posture does with the margin: Conservative sells a gain, and Aggressive buys back a loss with spare cash.",
  /**
   * A recorded trade's cash the entered balance doesn't include yet (#1210):
   * the figures count the account after it.
   */
  recordedIntoAccountHint: {
    buy: ({ account, amount }: { account: string; amount: string }) =>
      `The figures for ${account} take out the ${amount} you bought after you entered its balance.`,
    sell: ({ account, amount }: { account: string; amount: string }) =>
      `The figures for ${account} include the ${amount} you sold after you entered its balance.`,
  },
  /**
   * A recorded trade the entered holding balance doesn't include yet
   * (#1210): the figures count the holding after it.
   */
  recordedIntoHoldingHint: {
    buy: ({ amount, holding }: { amount: string; holding: string }) =>
      `The figures for ${holding} include the ${amount} you bought after you entered its balance.`,
    sell: ({ amount, holding }: { amount: string; holding: string }) =>
      `The figures for ${holding} take out the ${amount} you sold after you entered its balance.`,
  },
  reserve: tierLabels[ReconciliationAccountTier.Reserve],
  reserves: "Reserves",
  reservesHint:
    "The reserve every cash account keeps, as set on the Accounts page, in Everyday, Savings and Long-term.",
  salesHeading: "Sell by holding",
  sellHint: {
    beforeTransfers: (amount: string) =>
      `The ${amount} you sell goes into Long-term cash, so sell it before you make the transfers below. The targets are for after you sell it.`,
    inAnyOrder: (amount: string) =>
      `The ${amount} you sell goes into Long-term cash. The targets are for after you sell it.`,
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
      `The ${amount} you sell goes into ${account}, so sell it before you make the transfers below. The targets are for after you sell it.`,
    inAnyOrder: ({ account, amount }: { account: string; amount: string }) =>
      `The ${amount} you sell goes into ${account}. The targets are for after you sell it.`,
  },
  /** One account's part of a sale split over several (#1193). */
  sellIntoAccountPart: ({
    account,
    amount,
  }: {
    account: string;
    amount: string;
  }) => `${amount} goes into ${account}.`,
  /** Closes a sale split over several accounts (#1193). */
  sellSplitNote: {
    beforeTransfers:
      "Sell before you make the transfers below. The targets are for after you sell.",
    inAnyOrder: "The targets are for after you sell.",
  },
  setByCashShortfall: ({ amount }: { amount: string }) =>
    `Set by the ${amount} cash shortfall: a trade never leaves cash short.`,
  setByFreeCash: ({ amount }: { amount: string }) =>
    `Set by the ${amount} of free cash: a trade never leaves cash short.`,
  shortTerm: tierLabels[ReconciliationAccountTier.ShortTerm],
  tierTargetsHeading: "Cash tiers",
  toInvest: "To invest",
  toInvestments: "To investments",
  toInvestmentsHint: "The month's buy, which comes out of your cash.",
  toSell: "To sell",
  tradeBreakdown: "How the trade adds up",
  tradeBuy: ({ amount }: { amount: string }) => `Buy ${amount}`,
  tradeLeftHint:
    "What's left to trade after the trades you recorded this month.",
  tradeOutcomeHint: "The planned trade, with nothing holding it back.",
  tradeSell: ({ amount }: { amount: string }) => `Sell ${amount}`,
  tradeThisMonth: "Trade this month",
  tradeThisMonthHint:
    "The month's trade, worked out under Worked figures: the ledgers' trades, your posture and any limit.",
  transfersHeading: "Transfers",
  unallocatedCash: "Unallocated cash",
  unallocatedCashHint:
    "Free cash beyond what your ledgers hold: cash no ledger has claimed.",
  workedFigures: "Worked figures",
} as const;
