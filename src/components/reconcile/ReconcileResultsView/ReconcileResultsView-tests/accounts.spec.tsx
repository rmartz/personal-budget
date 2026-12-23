import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY } from "@/components/reconcile/ReconcileAccountTransfersView/ReconcileAccountTransfersView.copy";
import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { RECONCILE_TIER_TRANSFERS_VIEW_COPY } from "@/components/reconcile/ReconcileTierTransfersView.copy";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

afterEach(cleanup);

const { LongTerm, ShortTerm } = ReconciliationAccountTier;

const tierResult: ReconciliationResult = {
  cashBalances: { longTerm: 5000, reserve: 0, shortTerm: 3000 },
  cashGap: 0,
  grossInvestmentTarget: 0,
  holdingAllocations: [],
  investmentMargin: 0,
  ledgerCash: 0,
  recommendedInvestment: 0,
  tierTargets: { longTerm: 5000, reserve: 0, shortTerm: 3000 },
  tierTransfers: [{ amount: 400, from: ShortTerm, to: LongTerm }],
  unallocatedCash: 5000,
};

const accounts = [
  { id: "checking", name: "Pursue Checking" },
  { id: "thrift", name: "Thrift Checking" },
];

function renderResult(result: ReconciliationResult) {
  render(
    <ReconcileResultsView
      accounts={accounts}
      holdings={[]}
      posture={Posture.Balanced}
      result={result}
    />,
  );
}

describe("ReconcileResultsView transfers", () => {
  it("lists transfers by account when the month has them", () => {
    renderResult({
      ...tierResult,
      accountTransfers: [
        { amount: 500, fromAccountId: "thrift", toAccountId: "checking" },
      ],
      primaryAccountId: "checking",
      primaryInferred: true,
    });
    expect(
      screen.getByText(
        RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY.transfer({
          from: "Thrift Checking",
          to: "Pursue Checking",
        }),
      ),
    ).toBeDefined();
  });

  it("names the account a sale goes into", () => {
    renderResult({
      ...tierResult,
      recommendedInvestment: -80,
      tierTransfers: [],
      tradeAccountId: "thrift",
    });
    const hints = Object.values(COPY.sellIntoAccountHint).map((hint) =>
      hint({ account: "Thrift Checking", amount: "$80.00" }),
    );
    expect(hints.filter((hint) => screen.queryByText(hint))).toHaveLength(1);
  });

  it("names Long-term cash for a sale when its account is gone", () => {
    renderResult({
      ...tierResult,
      recommendedInvestment: -80,
      tierTransfers: [],
      tradeAccountId: "deleted",
    });
    const hints = Object.values(COPY.sellHint).map((hint) => hint("$80.00"));
    expect(hints.filter((hint) => screen.queryByText(hint))).toHaveLength(1);
  });

  it("lists tier-to-tier transfers for a month closed before account transfers", () => {
    renderResult(tierResult);
    const { tierLabel, transferArrow } = RECONCILE_TIER_TRANSFERS_VIEW_COPY;
    expect(
      screen.getByText(
        `${tierLabel[ShortTerm]} ${transferArrow} ${tierLabel[LongTerm]}`,
      ),
    ).toBeDefined();
  });
});
