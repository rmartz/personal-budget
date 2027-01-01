import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileResultsView } from "@/components/reconcile/ReconcileResultsView";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import {
  termHint,
  termText,
} from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { WORKED_FIGURE_ROW_COPY } from "@/components/reconcile/WorkedFigureRow";
import { Posture } from "@/lib/firebase/schema/investments";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

afterEach(cleanup);

// $9,000 in the accounts, Everyday and Savings targets of $4,600 and $120 of
// ledger cash, as `calculateReconciliation` works them out: the Long-term
// target is what is left after the trade, and unallocated cash is that less
// the ledger cash.
function makeResult(
  overrides: Partial<ReconciliationResult> = {},
): ReconciliationResult {
  return {
    cashBalances: { longTerm: 5000, reserve: 1000, shortTerm: 3000 },
    cashGap: 0,
    grossInvestmentTarget: 210,
    holdingAllocations: [],
    investmentMargin: 35,
    ledgerCash: 120,
    recommendedInvestment: 175,
    tierTargets: { longTerm: 4225, reserve: 2000, shortTerm: 2600 },
    tierTransfers: [],
    unallocatedCash: 4105,
    ...overrides,
  };
}

const format = (amount: number) => formatCurrency(amount);
// The tooltip's text is read out as part of its label.
const combinedLabel = COPY.expensesAndReserves;

function renderResult(result: ReconciliationResult) {
  render(
    <ReconcileResultsView
      holdings={[]}
      posture={Posture.Balanced}
      result={result}
    />,
  );
  openWorkedFigures();
  return screen.getByRole("group", { name: COPY.cashBreakdown });
}

// Each cash row's label and amount, in order.
function rows(group: HTMLElement): [string, string][] {
  return Array.from(group.querySelectorAll("dl > div")).map((row) => [
    termText(row.querySelector("dt")),
    row.querySelector("dd")?.textContent ?? "",
  ]);
}

describe("ReconcileResultsView — cash rows", () => {
  it("takes a buy and what is spoken for from the cash, down to the unallocated cash", () => {
    expect(rows(renderResult(makeResult()))).toEqual([
      [COPY.cashInAccounts, format(9000)],
      [COPY.toInvestments, format(175)],
      [combinedLabel, format(4600)],
      [COPY.freeCash, format(4225)],
      [COPY.ledgerCash, format(120)],
      [COPY.unallocatedCash, format(4105)],
    ]);
  });

  it("adds a sale to the cash", () => {
    const group = renderResult(
      makeResult({
        recommendedInvestment: -80,
        tierTargets: { longTerm: 4480, reserve: 2000, shortTerm: 2600 },
        unallocatedCash: 4360,
      }),
    );
    expect(rows(group)).toEqual([
      [COPY.cashInAccounts, format(9000)],
      [COPY.fromInvestments, COPY.plusAmount({ amount: format(80) })],
      [combinedLabel, format(4600)],
      [COPY.freeCash, format(4480)],
      [COPY.ledgerCash, format(120)],
      [COPY.unallocatedCash, format(4360)],
    ]);
  });

  it("leaves out the trade row when there is no trade", () => {
    const group = renderResult(
      makeResult({
        recommendedInvestment: 0,
        tierTargets: { longTerm: 4400, reserve: 2000, shortTerm: 2600 },
        unallocatedCash: 4280,
      }),
    );
    expect(rows(group).map(([label]) => label)).toEqual([
      COPY.cashInAccounts,
      combinedLabel,
      COPY.freeCash,
      COPY.ledgerCash,
      COPY.unallocatedCash,
    ]);
  });

  it("shows nothing left over as unallocated cash of zero", () => {
    // $4,720 covers the $4,600 of targets and the $120 of ledger cash exactly.
    const group = renderResult(
      makeResult({
        cashBalances: { longTerm: 120, reserve: 2000, shortTerm: 2600 },
        recommendedInvestment: 0,
        tierTargets: { longTerm: 120, reserve: 2000, shortTerm: 2600 },
        unallocatedCash: 0,
      }),
    );
    expect(rows(group).at(-1)).toEqual([COPY.unallocatedCash, format(0)]);
  });

  it("shows unallocated cash in no warning colour", () => {
    expect(renderResult(makeResult()).outerHTML).not.toMatch(
      /destructive|red-|amber-/,
    );
  });

  describe("with a cash gap", () => {
    // $4,000 of cash against $4,720 needed.
    const gapResult = makeResult({
      cashBalances: { longTerm: 0, reserve: 1000, shortTerm: 3000 },
      cashGap: 720,
      recommendedInvestment: 0,
      tierTargets: { longTerm: 120, reserve: 2000, shortTerm: 2600 },
      unallocatedCash: 0,
    });

    it("shows the shortfall as a negative cash gap", () => {
      // The tooltip's text is read out as part of its label.
      expect(rows(renderResult(gapResult)).at(-1)).toEqual([
        COPY.cashGap,
        "\u2212$720.00",
      ]);
    });

    it("shows the free cash below zero with a true minus sign", () => {
      // $4,000 of cash less $4,600 of expenses and reserves.
      expect(rows(renderResult(gapResult))).toContainEqual([
        COPY.freeCash,
        "\u2212$600.00",
      ]);
    });

    it("shows its amount in the amber of a warning, not the red of a bad state", () => {
      const html =
        renderResult(gapResult).querySelector("dl > div:last-child > dd")
          ?.outerHTML ?? "";
      expect([html.includes("amber-"), /destructive|red-/.test(html)]).toEqual([
        true,
        false,
      ]);
    });

    it("keeps its label in the normal colour", () => {
      expect(
        renderResult(gapResult).querySelector("dl > div:last-child > dt")
          ?.outerHTML,
      ).not.toMatch(/amber-|destructive|red-/);
    });
  });

  describe("with each account's target", () => {
    // $2,000 and $1,500 of reserves in Everyday and Savings, none in
    // Long-term: $3,500 of the $4,600, so $1,100 of expenses.
    const splitResult = makeResult({
      accountTargets: [
        {
          accountId: "checking",
          float: 2000,
          holds: 0,
          pays: 600,
          target: 2600,
          tier: ReconciliationAccountTier.ShortTerm,
        },
        {
          accountId: "savings",
          float: 1500,
          holds: 500,
          pays: 0,
          target: 2000,
          tier: ReconciliationAccountTier.Reserve,
        },
      ],
    });

    it("splits expenses and reserves into two rows", () => {
      expect(rows(renderResult(splitResult)).slice(2, 4)).toEqual([
        [COPY.billsAndCards, format(1100)],
        [COPY.reserves, format(3500)],
      ]);
    });

    it.each([COPY.billsAndCards, COPY.reserves])(
      "marks %s as taken away before its label",
      (label) => {
        const term = Array.from(
          renderResult(splitResult).querySelectorAll("dt"),
        ).find((t) => termText(t) === label);
        expect(
          Array.from(term?.querySelectorAll("[data-operator]") ?? []).map(
            (marker) => marker.textContent.trim(),
          ),
        ).toEqual(["−", WORKED_FIGURE_ROW_COPY.subtracted]);
      },
    );

    it("leaves the cash in the accounts unmarked", () => {
      expect(
        renderResult(splitResult)
          .querySelector("dl > div:first-child > dt")
          ?.querySelector("[data-operator]"),
      ).toBeNull();
    });

    it("shows negative expenses, such as a card's credit balance, below zero", () => {
      // $5,000 of reserves against $4,600 of targets: the expenses are
      // -$400, a credit.
      const credit = makeResult({
        accountTargets: [
          { ...splitResult.accountTargets![0]!, float: 3000 },
          { ...splitResult.accountTargets![1]!, float: 2000 },
        ],
      });
      expect(rows(renderResult(credit)).slice(2, 4)).toEqual([
        [COPY.billsAndCards, "−$400.00"],
        [COPY.reserves, format(5000)],
      ]);
    });

    it.each([
      [COPY.billsAndCards, COPY.billsAndCardsHint],
      [COPY.reserves, COPY.reservesHint],
    ])("explains %s in a tooltip", (label, hint) => {
      const term = Array.from(
        renderResult(splitResult).querySelectorAll("dt"),
      ).find((t) => termText(t) === label);
      expect(termHint(term)).toBe(hint);
    });
  });

  it("explains what expenses and reserves are in a tooltip", () => {
    const group = renderResult(makeResult());
    const combined = Array.from(group.querySelectorAll("dt")).find(
      (term) => termText(term) === COPY.expensesAndReserves,
    );
    expect(termHint(combined)).toBe(COPY.expensesAndReservesHint);
  });
});
