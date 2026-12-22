import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

// The account types' names, as the Accounts page shows them.
const { tierLabels } = ACCOUNTS_PAGE_COPY;

export const RECONCILE_RESULTS_VIEW_COPY = {
  allocationsHeading: "Buy by holding",
  alreadyInvestedStep: "Already invested this month",
  billsAndReserves: "Bills and reserves",
  billsAndReservesHint:
    "The Everyday and Savings targets (their accounts' reserves plus bills and card charges) and the Long-term accounts' reserves. The Cash tiers table below shows the Everyday and Savings targets, lowered by any cash gap.",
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
    `Your ledgers hold ${amount} more cash than your accounts have free after bills and reserves.`,
  cashHeading: "Cash",
  cashInAccounts: "Cash in accounts",
  current: "Current",
  deletedHolding: "Deleted holding",
  estimatedBills: (count: number) =>
    `Includes ${String(count)} estimated ${count === 1 ? "bill" : "bills"}`,
  freeCash: "Free cash",
  fromInvestments: "From investments",
  gapHint: ({ amount }: { amount: string }) =>
    `Targets are lowered by the ${amount} cash gap, from Long-term first.`,
  heading: "Recommendation",
  investedInLedgers: "Invested in ledgers",
  investedInLedgersHint:
    "What the ledgers held invested at the start of the month, before this month's trades.",
  investmentMargin: "Investment margin",
  investmentsHeading: "Investments",
  investmentValue: "Investment value",
  ledgerCash: "Ledger cash",
  ledgerTradesHint:
    "Every ledger's trades this month added together: a positive amount invests, a negative one sells.",
  ledgerTradesStep: "Total ledger trades",
  longTerm: tierLabels[ReconciliationAccountTier.LongTerm],
  marginBreakdown: "How the margin adds up",
  /** An amount taken away in the cash rows. */
  minusAmount: ({ amount }: { amount: string }) => `−${amount}`,
  noFreeCash:
    "No cash is free for a buy this month: a trade never leaves cash short.",
  noHoldingsToSell: "There are no holdings to sell.",
  noTrade: "No trade this month",
  /** An amount added in the cash rows. */
  plannedTrade: "Planned trade",
  plusAmount: ({ amount }: { amount: string }) => `+${amount}`,
  posture: "Posture",
  postureLabels: {
    [Posture.Aggressive]: "Aggressive",
    [Posture.Balanced]: "Balanced",
    [Posture.Conservative]: "Conservative",
  },
  postureStep: ({ posture }: { posture: string }) => `${posture} posture`,
  reserve: tierLabels[ReconciliationAccountTier.Reserve],
  sellHint: {
    beforeTransfers: (amount: string) =>
      `The ${amount} you sell goes into Long-term cash, so sell it before you make the transfers below. The targets are for after you sell it.`,
    inAnyOrder: (amount: string) =>
      `The ${amount} you sell goes into Long-term cash. The targets are for after you sell it.`,
  },
  setByCashShortfall: ({ amount }: { amount: string }) =>
    `Set by the ${amount} cash shortfall: a trade never leaves cash short.`,
  setByFreeCash: ({ amount }: { amount: string }) =>
    `Set by the ${amount} of free cash: a trade never leaves cash short.`,
  shortTerm: tierLabels[ReconciliationAccountTier.ShortTerm],
  target: "Target",
  tier: "Tier",
  tierTargetsHeading: "Cash tiers",
  toInvest: "To invest",
  toInvestments: "To investments",
  toSell: "To sell",
  tradeBreakdown: "How the trade adds up",
  transfersHeading: "Transfers",
  unallocatedCash: "Unallocated cash",
  workedFigures: "Worked figures",
} as const;
