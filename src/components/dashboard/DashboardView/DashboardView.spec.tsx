import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import { DASHBOARD_CARD_COPY } from "@/components/dashboard/DashboardCard/DashboardCard.copy";
import {
  DashboardView,
  type DashboardViewProps,
} from "@/components/dashboard/DashboardView";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import {
  makeDashboardGoal,
  makeDashboardLedger,
  makeDashboardProps,
  makeEmptyDashboardProps,
  makeOutcome,
} from "@/components/dashboard/DashboardView/fixtures";
import { GOAL_CARD_COPY, GOALS_LIST_COPY } from "@/components/goals/copy";
import {
  MISSING_INPUTS_CARD_COPY,
  RECOMMENDATION_CARD_COPY,
  TARGET_ALLOCATION_COPY,
} from "@/components/investments/copy";
import { OVERSPENT_LABEL_COPY } from "@/components/ledgers/copy";
import { RECONCILE_RESULTS_VIEW_COPY } from "@/components/reconcile/ReconcileResultsView.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  makeClosedMonth,
  makeInvestmentsSummaryData,
  makeReconciliationResult,
} from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

function renderView(overrides: Partial<DashboardViewProps> = {}) {
  render(<DashboardView {...makeDashboardProps(overrides)} />);
}

function renderReconcile(overrides: Partial<DashboardViewProps["reconcile"]>) {
  renderView({
    reconcile: { ...makeDashboardProps().reconcile, ...overrides },
  });
}

describe("DashboardView", () => {
  it("links each area to its page, money first and setup last", () => {
    renderView();
    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual([
      "/ledgers",
      "/goals",
      "/reconcile",
      "/investments",
      "/accounts",
      "/expenses",
      "/annuities",
    ]);
  });

  it("keeps the other areas' figures when one fails to load", () => {
    renderView({ goals: { goals: [], status: "error" } });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByText(COPY.expenseCount(4))).toBeDefined();
  });

  it("says what each area is missing for a new user", () => {
    render(<DashboardView {...makeEmptyDashboardProps()} />);
    for (const text of [
      COPY.noOpenGoals,
      COPY.noAccounts,
      COPY.noExpenses,
      COPY.noAnnuities,
      MISSING_INPUTS_CARD_COPY.cashAccounts.title,
    ]) {
      expect(screen.getByText(text)).toBeDefined();
    }
  });

  it("says there are no ledgers where they are needed", () => {
    render(<DashboardView {...makeEmptyDashboardProps()} />);
    expect(screen.getAllByText(COPY.noLedgers)).toHaveLength(2);
  });

  it("notes the reconcile and investments figures that may be out of date", () => {
    const { investments, reconcile } = makeDashboardProps();
    renderView({
      investments: { ...investments, isOutOfDate: true },
      reconcile: { ...reconcile, isOutOfDate: true },
    });
    expect(screen.getAllByText(DASHBOARD_CARD_COPY.outOfDate)).toHaveLength(2);
  });
});

describe("DashboardView ledgers", () => {
  it("shows the ledgers' total", () => {
    renderView();
    expect(screen.getByText("$2,300.00")).toBeDefined();
  });

  it("lists an overspent ledger's balance in red", () => {
    renderView({
      ledgers: {
        ledgers: [
          makeDashboardLedger(),
          makeDashboardLedger({
            cashBalance: -130,
            id: "car",
            investmentBalance: 0,
            name: "Car",
          }),
        ],
        status: "ready",
      },
    });
    expect(screen.getByText("-$130.00").className).toContain(
      "text-destructive",
    );
  });

  it("flags no ledger when none is overspent", () => {
    renderView();
    expect(screen.queryByText(OVERSPENT_LABEL_COPY.label)).toBeNull();
  });
});

describe("DashboardView goals", () => {
  it("counts the open goals", () => {
    renderView();
    expect(screen.getByText(GOALS_LIST_COPY.goalCount(2))).toBeDefined();
  });

  it("counts the fully funded goals", () => {
    renderView();
    expect(screen.getByText(GOALS_LIST_COPY.fullyFundedCount(1))).toBeDefined();
  });

  describe("over a goal's target", () => {
    const goals: DashboardViewProps["goals"] = {
      goals: [
        makeDashboardGoal({
          name: "New Sofa",
          purchases: [{ amount: 1150, date: "2026-11-02", id: "p1" }],
          targetAmount: 1000,
        }),
      ],
      status: "ready",
    };

    it("names the goal", () => {
      renderView({ goals });
      expect(screen.getByText("New Sofa")).toBeDefined();
    });

    it("gives how far over it is in the warning tone", () => {
      renderView({ goals });
      expect(
        screen.getByText(GOAL_CARD_COPY.overTargetLabel("$150.00")).className,
      ).toContain("text-amber-700");
    });
  });

  it("doesn't call out a goal spent ahead of its funding", () => {
    renderView({
      goals: {
        goals: [
          makeDashboardGoal({
            fundedAmount: 100,
            name: "Spent Ahead",
            owedAmount: 200,
            purchases: [{ amount: 300, date: "2026-11-02", id: "p1" }],
          }),
        ],
        status: "ready",
      },
    });
    expect(screen.queryByText("Spent Ahead")).toBeNull();
  });
});

describe("DashboardView reconcile", () => {
  it("counts every balance still to enter", () => {
    renderReconcile({
      outcome: makeOutcome({
        completeness: { isComplete: false, missingAccountIds: ["a"] },
        missingCardIds: ["b"],
        missingHoldingIds: ["c", "d"],
        result: undefined,
      }),
    });
    expect(screen.getByText(COPY.balancesToEnter(4))).toBeDefined();
  });

  it("shows the unallocated cash once every balance is in", () => {
    renderReconcile({
      outcome: makeOutcome({
        result: makeReconciliationResult({ unallocatedCash: 725 }),
      }),
    });
    expect(screen.getByText(COPY.unallocatedCash("$725.00"))).toBeDefined();
  });

  it("shows a cash gap without an alarm colour", () => {
    renderReconcile({
      outcome: makeOutcome({
        result: makeReconciliationResult({ cashGap: 240, unallocatedCash: 0 }),
      }),
    });
    expect(screen.getByText(COPY.cashGap("-$240.00")).className).not.toContain(
      "text-destructive",
    );
  });

  it("asks for a holding when the ledgers need one", () => {
    renderReconcile({
      outcome: makeOutcome({ holdingsNeeded: true, result: undefined }),
    });
    expect(
      screen.getByText(MISSING_INPUTS_CARD_COPY.holdings.title),
    ).toBeDefined();
  });

  it("gives a sale last month closed with", () => {
    renderReconcile({
      lastClosed: makeClosedMonth({
        outcome: makeOutcome({
          result: makeReconciliationResult({ recommendedInvestment: -75 }),
        }),
      }),
    });
    expect(
      screen.getByText(COPY.lastResult.toSell("October 2026", "$75.00")),
    ).toBeDefined();
  });

  it("gives a cash gap last month closed with before any trade", () => {
    renderReconcile({
      lastClosed: makeClosedMonth({
        outcome: makeOutcome({
          result: makeReconciliationResult({
            cashGap: 310,
            recommendedInvestment: -75,
          }),
        }),
      }),
    });
    expect(
      screen.getByText(COPY.lastResult.cashGap("October 2026", "$310.00")),
    ).toBeDefined();
  });

  it("says when last month can't be read", () => {
    renderReconcile({ isLastUnavailable: true, lastClosed: undefined });
    expect(
      screen.getByText(COPY.lastUnavailable("October 2026")),
    ).toBeDefined();
  });

  it("says when the figure counts estimated bills", () => {
    renderReconcile({
      outcome: makeOutcome({ estimatedExpenseIds: ["electric", "water"] }),
    });
    expect(
      screen.getByText(RECONCILE_RESULTS_VIEW_COPY.estimatedBills(2)),
    ).toBeDefined();
  });

  it("says when last month closed without a result", () => {
    renderReconcile({
      lastClosed: makeClosedMonth({
        outcome: makeOutcome({ result: undefined }),
      }),
    });
    expect(
      screen.getByText(COPY.closedWithoutResult("October 2026")),
    ).toBeDefined();
  });
});

describe("DashboardView investments", () => {
  it("shows the recommended trade", () => {
    renderView();
    expect(
      screen.getByText(RECOMMENDATION_CARD_COPY.buy("$330.00")),
    ).toBeDefined();
  });

  it("sets each holding's share against its target", () => {
    renderView();
    expect(
      screen.getByText(TARGET_ALLOCATION_COPY.current(65, 5)),
    ).toBeDefined();
  });

  it("shows a holding's target until a month is saved", () => {
    renderView({
      investments: { data: makeInvestmentsSummaryData(), status: "ready" },
    });
    expect(
      screen.getByText(TARGET_ALLOCATION_COPY.targetLabel(60)),
    ).toBeDefined();
  });

  it("shows only targets when a holding has no balance for the month", () => {
    const { data } = makeDashboardProps().investments;
    renderView({
      investments: {
        data: {
          ...data,
          holdingSnapshot: {
            holdingBalances: { "acct-stocks": 6500 },
            month: "2026-10",
          },
        },
        status: "ready",
      },
    });
    expect(
      [60, 40].map((percent) =>
        screen.queryByText(TARGET_ALLOCATION_COPY.targetLabel(percent)),
      ),
    ).not.toContain(null);
  });

  it("recommends nothing without ledgers", () => {
    renderView({
      investments: {
        data: makeInvestmentsSummaryData({ ledgerFigures: [] }),
        status: "ready",
      },
    });
    expect(screen.getByText(COPY.noLedgers)).toBeDefined();
  });
});

describe("DashboardView setup areas", () => {
  it("counts the accounts of each type", () => {
    renderView();
    expect(
      screen.getByText(
        ACCOUNTS_PAGE_COPY.accountsSublabel([
          { count: 1, tier: ReconciliationAccountTier.ShortTerm },
          { count: 1, tier: ReconciliationAccountTier.Reserve },
        ]),
      ),
    ).toBeDefined();
  });

  it("totals the annuities by month", () => {
    renderView();
    expect(screen.getByText(COPY.annuitiesMonthly("$435.50"))).toBeDefined();
  });

  it("names its areas as the navigation does", () => {
    renderView();
    expect(
      screen.getByRole("link", { name: APP_SHELL_COPY.linkExpenses }),
    ).toBeDefined();
  });
});
