import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY as TRANSFERS_COPY } from "@/components/reconcile/ReconcileAccountTransfersView/ReconcileAccountTransfersView.copy";
import { RECONCILE_CASH_TIERS_VIEW_COPY as TIERS_COPY } from "@/components/reconcile/ReconcileCashTiersView/ReconcileCashTiersView.copy";
import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

// A gap month with only a Long-term Account holding $500, which keeps
// Everyday's target. Selling $2,000 still leaves cash $500 short of
// Everyday's $3,000, so its target is lowered to the $2,500 after the sale.
function renderEverydayInLongTerm() {
  render(
    <ReconcileResultsView
      accounts={[{ id: "mm", name: "Money Market" }]}
      holdings={[]}
      posture={Posture.Balanced}
      result={makeReconciliationResult({
        accountTargets: [
          {
            accountId: "mm",
            float: 0,
            holds: 0,
            pays: 2500,
            target: 2500,
            tier: LongTerm,
          },
        ],
        accountTransfers: [],
        cashBalances: { longTerm: 500, reserve: 0, shortTerm: 0 },
        cashGap: 500,
        primaryAccountId: "mm",
        recommendedInvestment: -2000,
        tierTargets: { longTerm: 0, reserve: 0, shortTerm: 3000 },
        tierTransfers: [],
        tradeAccountId: "mm",
      })}
    />,
  );
}

// A gap month with no Long-term Account: its target is kept in Savings, so
// the $1,000 sale settles there and fills Savings' lowered $1,000 target.
function renderSaleIntoSavings() {
  render(
    <ReconcileResultsView
      accounts={[
        { id: "checking", name: "Pursue Checking" },
        { id: "savings", name: "Alley Savings" },
      ]}
      holdings={[]}
      posture={Posture.Balanced}
      result={makeReconciliationResult({
        accountTargets: [
          {
            accountId: "checking",
            float: 1000,
            holds: 0,
            pays: 1600,
            target: 2600,
            tier: ShortTerm,
          },
          {
            accountId: "savings",
            float: 2000,
            holds: 0,
            pays: 0,
            target: 1000,
            tier: Reserve,
          },
        ],
        accountTransfers: [],
        cashBalances: { longTerm: 0, reserve: 0, shortTerm: 2600 },
        cashGap: 1100,
        primaryAccountId: "checking",
        recommendedInvestment: -1000,
        tierTargets: { longTerm: 100, reserve: 2000, shortTerm: 2600 },
        tierTransfers: [],
        tradeAccountId: "savings",
        tradeSettlements: [{ accountId: "savings", amount: -1000 }],
      })}
    />,
  );
}

describe("ReconcileResultsView — a tier with no Account (#1213)", () => {
  it("needs no transfers when a sale fills the Savings that keeps Long-term", () => {
    renderSaleIntoSavings();
    expect(screen.getByText(TRANSFERS_COPY.emptyState.sell)).toBeDefined();
  });

  it("shows its target inside the tier that keeps it", () => {
    renderEverydayInLongTerm();
    expect(screen.queryByText(COPY.shortTerm)).toBeNull();
    expect(
      screen.getByText(TIERS_COPY.includesTier({ tier: COPY.shortTerm })),
    ).toBeDefined();
  });

  it("needs no transfers when the sale fills the tier that keeps it", () => {
    renderEverydayInLongTerm();
    expect(screen.getByText(TRANSFERS_COPY.emptyState.sell)).toBeDefined();
  });
});
