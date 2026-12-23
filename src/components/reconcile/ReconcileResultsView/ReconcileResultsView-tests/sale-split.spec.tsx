import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY } from "@/components/reconcile/ReconcileAccountTransfersView/ReconcileAccountTransfersView.copy";
import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { Posture } from "@/lib/firebase/schema/investments";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

afterEach(cleanup);

const accounts = [
  { id: "checking", name: "Pursue Checking" },
  { id: "mm", name: "Money Market" },
  { id: "thrift", name: "Thrift Checking" },
];

const holdings = [
  { id: "bonds", name: "Bonds" },
  { id: "stocks", name: "US Stocks" },
];

// A $600 sale: $480 of Bonds into Money Market, $120 of US Stocks into
// Thrift Checking.
const sale: ReconciliationResult = {
  accountTransfers: [],
  cashBalances: { longTerm: 2000, reserve: 0, shortTerm: 3000 },
  cashGap: 0,
  grossInvestmentTarget: 0,
  holdingAllocations: [],
  holdingSales: [
    { accountId: "bonds", allocatedAmount: 480 },
    { accountId: "stocks", allocatedAmount: 120 },
  ],
  investmentMargin: 0,
  ledgerCash: 0,
  primaryAccountId: "checking",
  recommendedInvestment: -600,
  tierTargets: { longTerm: 2600, reserve: 0, shortTerm: 3000 },
  tierTransfers: [],
  tradeAccountId: "mm",
  tradeSettlements: [
    { accountId: "mm", amount: -480 },
    { accountId: "thrift", amount: -120 },
  ],
  unallocatedCash: 0,
};

function renderSale(result: ReconciliationResult) {
  render(
    <ReconcileResultsView
      accounts={accounts}
      holdings={holdings}
      posture={Posture.Balanced}
      result={result}
    />,
  );
}

describe("ReconcileResultsView — a sale split by holding", () => {
  it("lists what to sell of each holding", () => {
    renderSale(sale);
    const list = screen.getByRole("list", { name: COPY.salesHeading });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Bonds$480.00", "US Stocks$120.00"]);
  });

  it("shows no buy list in a sale month", () => {
    renderSale(sale);
    expect(
      screen.queryByRole("list", { name: COPY.allocationsHeading }),
    ).toBeNull();
  });

  it("shows no sale list for a month closed before the split", () => {
    renderSale({ ...sale, holdingSales: undefined });
    expect(screen.queryByRole("list", { name: COPY.salesHeading })).toBeNull();
  });

  it.each([
    ["Money Market", "$480.00"],
    ["Thrift Checking", "$120.00"],
  ])("names %s and its part of the sale in the note", (account, amount) => {
    renderSale(sale);
    expect(
      screen.getByText(COPY.sellIntoAccountPart({ account, amount })),
    ).toBeDefined();
  });

  it("closes a split sale's note with the targets note", () => {
    renderSale(sale);
    expect(screen.getByText(COPY.sellSplitNote.inAnyOrder)).toBeDefined();
  });

  it("names the one account a sale goes into, even when it isn't the trade account", () => {
    renderSale({
      ...sale,
      tradeSettlements: [{ accountId: "thrift", amount: -600 }],
    });
    expect(
      screen.getByText(
        COPY.sellIntoAccountHint.inAnyOrder({
          account: "Thrift Checking",
          amount: "$600.00",
        }),
      ),
    ).toBeDefined();
  });

  it.each(["Money Market", "Thrift Checking"])(
    "lists a sell line for %s",
    (account) => {
      renderSale(sale);
      expect(
        screen.getByText(
          RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY.sellInto({ account }),
        ),
      ).toBeDefined();
    },
  );
});

describe("ReconcileResultsView — trades recorded since the cash was entered (#1210)", () => {
  it("says a recorded sale counts as already in its account", () => {
    renderSale({
      ...sale,
      recommendedInvestment: 0,
      recordedSettlements: [{ accountId: "mm", amount: -480 }],
      tradeSettlements: undefined,
    });
    expect(
      screen.getByText(
        COPY.recordedIntoAccountHint.sell({
          account: "Money Market",
          amount: "$480.00",
        }),
      ),
    ).toBeDefined();
  });

  it("says a recorded sale counts as already off its holding", () => {
    renderSale({
      ...sale,
      recommendedInvestment: 0,
      recordedHoldingTrades: [{ amount: -120, holdingId: "stocks" }],
      tradeSettlements: undefined,
    });
    expect(
      screen.getByText(
        COPY.recordedIntoHoldingHint.sell({
          amount: "$120.00",
          holding: "US Stocks",
        }),
      ),
    ).toBeDefined();
  });
});
