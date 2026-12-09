import { Posture } from "@/lib/firebase/schema/investments";

export const RECONCILE_RESULTS_VIEW_COPY = {
  allocationsHeading: "Buy by holding",
  current: "Current",
  grossInvestmentTarget: "Ledger investment target",
  heading: "Recommendation",
  investmentMargin: "Investment margin",
  ledgerCash: "Ledger cash",
  longTerm: "Long-term",
  posture: "Posture",
  postureLabels: {
    [Posture.Aggressive]: "Aggressive",
    [Posture.Balanced]: "Balanced",
    [Posture.Conservative]: "Conservative",
  },
  reserve: "Reserve",
  shortTerm: "Short-term",
  target: "Target",
  tier: "Tier",
  tierTargetsHeading: "Cash tiers",
  toInvest: "To invest",
  toSell: "To sell",
  transfersHeading: "Transfers",
  unallocatedCash: "Unallocated cash",
} as const;
