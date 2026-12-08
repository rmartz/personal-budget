import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import type {
  HoldingSplitRow,
  InvestmentsSummary,
  LedgerInvestmentRow,
} from "@/lib/reconciliation/investments-summary";

export function makeInvestmentAccount(
  overrides: Partial<InvestmentAccount> = {},
): InvestmentAccount {
  return {
    id: "acct-stocks",
    name: "US Stocks (VTI)",
    currentPercent: 55,
    targetPercent: 60,
    ...overrides,
  };
}

export function makeLedgerInvestmentRow(
  overrides: Partial<LedgerInvestmentRow> = {},
): LedgerInvestmentRow {
  return {
    cashBalance: 2000,
    investmentBalance: 6400,
    ledgerId: "ledger-primary",
    ledgerName: "Primary",
    netBuySell: 450,
    ...overrides,
  };
}

export function makeHoldingSplitRow(
  overrides: Partial<HoldingSplitRow> = {},
): HoldingSplitRow {
  return {
    accountId: "acct-stocks",
    accountName: "US Stocks (VTI)",
    amount: 330,
    ...overrides,
  };
}

export function makeInvestmentsSummary(
  overrides: Partial<InvestmentsSummary> = {},
): InvestmentsSummary {
  return {
    buysTotal: 450,
    holdingSplit: [makeHoldingSplitRow()],
    ledgerRows: [makeLedgerInvestmentRow()],
    margin: undefined,
    recommendedAmount: 330,
    sellsTotal: 120,
    totalInvested: 6400,
    ...overrides,
  };
}
