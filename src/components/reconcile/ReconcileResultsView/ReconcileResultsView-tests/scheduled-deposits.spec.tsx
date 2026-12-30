import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import {
  groupRows,
  termHint,
  termText,
} from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { Posture } from "@/lib/firebase/schema/investments";
import { makeReconciliationResult } from "@/lib/reconciliation/fixtures";
import { recommendTrade } from "@/lib/reconciliation/posture-recommendation";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

afterEach(cleanup);

function renderResult(overrides: Partial<ReconciliationResult>) {
  render(
    <ReconcileResultsView
      holdings={[]}
      posture={Posture.Balanced}
      result={makeReconciliationResult(overrides)}
    />,
  );
}

const cashCard = () => screen.getByRole("region", { name: COPY.cashHeading });

/** The Cash card's lines above its worked figures. */
const cardRows = () =>
  Array.from(cashCard().querySelector("dl")?.children ?? []).map((row) => [
    termText(row.querySelector("dt")),
    row.querySelector("dd")?.textContent,
  ]);

/** Why the trade isn't the planned one: the tooltip on its last row. */
const outcomeHint = () =>
  termHint(
    Array.from(
      screen
        .getByRole("group", { name: COPY.tradeBreakdown })
        .querySelectorAll("dt"),
    ).at(-1),
  );

/** A buy cut to what of $2,000 the scheduled deposits leave. */
function renderCutBuy(scheduledDeposits: number, alreadyInvestedThisMonth = 0) {
  const trade = recommendTrade({
    alreadyInvestedThisMonth,
    freeCash: 2000,
    invested: 5000,
    ledgerTarget: 800,
    margin: 0,
    posture: Posture.Balanced,
    scheduledDeposits,
  });
  renderResult({
    grossInvestmentTarget: 800,
    recommendedInvestment: trade.amount,
    trade,
  });
  openWorkedFigures();
}

describe("ReconcileResultsView — deposits scheduled for Ledgers (#1359)", () => {
  it("shows only the unallocated cash when nothing is scheduled", () => {
    renderResult({});
    expect(cardRows()).toEqual([[COPY.unallocatedCash, "$9,180.00"]]);
  });

  it("takes them off the cash not yet in a Ledger", () => {
    renderResult({
      scheduledDeposits: { amount: 1500, stillToCome: 0 },
      unallocatedCash: 7680,
    });
    expect(cardRows()).toEqual([
      [COPY.notInLedger, "$9,180.00"],
      [COPY.scheduledForLedgers, "$1,500.00"],
      [COPY.unallocatedCash, "$7,680.00"],
    ]);
  });

  it("adds the worked figures up to the cash not yet in a Ledger", () => {
    renderResult({
      scheduledDeposits: { amount: 1500, stillToCome: 0 },
      unallocatedCash: 7680,
    });
    openWorkedFigures();
    expect(groupRows(COPY.cashBreakdown).at(-1)).toEqual([
      COPY.notInLedger,
      "$9,180.00",
    ]);
  });

  it("says what income still has to bring", () => {
    renderResult({
      scheduledDeposits: { amount: 9780, stillToCome: 600 },
      unallocatedCash: 0,
    });
    expect([
      cardRows().at(-1),
      cashCard().textContent.includes(COPY.stillToCome({ amount: "$600.00" })),
    ]).toEqual([[COPY.unallocatedCash, "$0.00"], true]);
  });

  it("says what is still to come for the Bills just outside the month (#1360)", () => {
    const line = COPY.nearbyStillToCome({ amount: "$400.00" });
    renderResult({ nearbyBills: { held: [], stillToCome: 400 } });
    expect(cashCard().textContent).toContain(line);
    cleanup();
    renderResult({ nearbyBills: { held: [], stillToCome: 0 } });
    expect(cashCard().textContent).not.toContain(line);
  });

  it("shows them under a cash gap", () => {
    // $7,000 is needed before the Ledgers' $2,000, and $6,500 is there.
    renderResult({
      cashBalances: { longTerm: 2000, reserve: 3000, shortTerm: 1500 },
      cashGap: 500,
      recommendedInvestment: 0,
      scheduledDeposits: { amount: 300, stillToCome: 300 },
      tierTargets: { longTerm: 2000, reserve: 3200, shortTerm: 1800 },
      unallocatedCash: 0,
    });
    expect(cardRows()).toEqual([
      [COPY.cashGap, "\u2212$500.00"],
      [COPY.scheduledForLedgers, "$300.00"],
    ]);
  });

  it("takes what they leave no cash for off the buy", () => {
    renderCutBuy(1500);
    expect(groupRows(COPY.tradeBreakdown)).toContainEqual([
      COPY.beyondUnallocatedCashStep,
      "$300.00",
    ]);
  });

  it.each([
    ["part of", 1500, COPY.setByUnallocatedCash({ amount: "$500.00" })],
    ["all", 2000, COPY.noCashAfterDeposits],
  ])(
    "says why when deposits take %s the buy's cash",
    (_name, scheduled, hint) => {
      renderCutBuy(scheduled);
      expect(outcomeHint()).toBe(hint);
    },
  );

  it.each([
    ["nothing", 0],
    ["a buy", 150],
  ])(
    "says at a glance why no buy is left after %s was recorded",
    (_name, alreadyInvested) => {
      renderCutBuy(2000, alreadyInvested);
      const result = screen
        .getByRole("region", { name: COPY.investmentsHeading })
        .querySelector("dl dd");
      expect(termHint(result)).toBe(COPY.noCashAfterDeposits);
    },
  );
});
