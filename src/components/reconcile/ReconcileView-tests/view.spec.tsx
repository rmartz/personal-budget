import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAGE_BREADCRUMB_COPY } from "@/components/breadcrumb/PageBreadcrumb";
import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { RECONCILE_BALANCE_INPUTS_COPY } from "@/components/reconcile/ReconcileBalanceInputsView";
import { RECONCILE_CARD_INPUTS_VIEW_COPY } from "@/components/reconcile/ReconcileCardInputsView";
import { RECONCILE_CASH_TIERS_VIEW_COPY } from "@/components/reconcile/ReconcileCashTiersView/ReconcileCashTiersView.copy";
import { RECONCILE_CLOSED_INPUTS_VIEW_COPY } from "@/components/reconcile/ReconcileClosedInputsView.copy";
import { RECONCILE_INVESTMENT_INPUTS_VIEW_COPY } from "@/components/reconcile/ReconcileInvestmentInputsView.copy";
import { RECONCILE_MISSING_INPUTS_VIEW_COPY } from "@/components/reconcile/ReconcileMissingInputsView.copy";
import { RECONCILE_MONTH_PICKER_VIEW_COPY } from "@/components/reconcile/ReconcileMonthPickerView.copy";
import { RECONCILE_OUTCOME_VIEW_COPY } from "@/components/reconcile/ReconcileOutcomeView.copy";
import { RECONCILE_RESULTS_VIEW_COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { openWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/open-worked-figures";
import { termValue } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView-tests/term-text";
import { RECONCILE_SAVE_STATUS_VIEW_COPY } from "@/components/reconcile/ReconcileSaveStatusView.copy";
import type { ReconcileViewProps } from "@/components/reconcile/ReconcileView";
import { RECONCILE_VIEW_COPY } from "@/components/reconcile/ReconcileView.copy";
import {
  complete,
  incomplete,
  renderView,
} from "@/components/reconcile/ReconcileView-tests/fixtures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { makeClosedMonth } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

describe("ReconcileView", () => {
  it("names the account that pays each card in the card inputs", () => {
    renderView({
      cardPayments: [
        {
          accountId: "a1",
          accountName: "Checking",
          amount: 0,
          cardId: "rewards",
          chosen: true,
          primaryKnown: false,
          name: "Rewards Card",
        },
      ],
      cards: [{ id: "rewards", name: "Rewards Card" }],
    });
    expect(
      screen.getByText(
        CARD_PAYMENT_COPY.payment({ account: "Checking", dueDay: undefined }),
      ),
    ).toBeDefined();
  });

  it("sums the cards' pending charges under the account that holds them (#1422)", () => {
    const tier = ReconciliationAccountTier.ShortTerm;
    renderView({
      cardReserves: [
        { accountId: "a1", amount: 90 },
        { accountId: "a1", amount: 120 },
      ],
      outcome: {
        ...complete,
        result: {
          ...complete.result!,
          accountTargets: [
            {
              accountId: "a1",
              float: 0,
              holds: 210,
              pays: 0,
              target: 210,
              tier,
            },
          ],
        },
      },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: RECONCILE_RESULTS_VIEW_COPY.shortTerm,
      }),
    );
    expect(
      screen.getByText(
        RECONCILE_CASH_TIERS_VIEW_COPY.creditCardReserve({ amount: "$210.00" }),
      ),
    ).toBeDefined();
  });

  it("splits the cards' balances from Bills on the Cash card", () => {
    renderView({
      cardBalances: { rewards: { statementBalance: 300, totalBalance: 390 } },
      cards: [{ id: "rewards", name: "Rewards Card" }],
      outcome: {
        ...complete,
        result: {
          ...complete.result!,
          accountTargets: [
            {
              accountId: "a1",
              float: 0,
              holds: 90,
              pays: 410,
              target: 500,
              tier: ReconciliationAccountTier.ShortTerm,
            },
          ],
        },
      },
    });
    openWorkedFigures();
    expect(
      [
        RECONCILE_RESULTS_VIEW_COPY.bills,
        RECONCILE_RESULTS_VIEW_COPY.creditCards,
      ].map(termValue),
    ).toEqual(["$110.00", "$390.00"]);
  });

  it("has a breadcrumb back to the dashboard", () => {
    renderView();
    expect(
      screen.getByRole("navigation", { name: PAGE_BREADCRUMB_COPY.navLabel })
        .textContent,
    ).toBe(
      `${PAGE_BREADCRUMB_COPY.dashboard} / ${RECONCILE_VIEW_COPY.pageHeading}`,
    );
  });

  it("renders the Reconcile heading", () => {
    renderView();
    expect(
      screen.getByRole("heading", { name: RECONCILE_VIEW_COPY.pageHeading }),
    ).toBeDefined();
  });

  it("says why there is no recommendation when a holding can't be read", () => {
    renderView({
      hasUnreadableHolding: true,
      outcome: { ...complete, result: undefined },
    });
    expect(
      screen.getByText(RECONCILE_MISSING_INPUTS_VIEW_COPY.unreadableHolding),
    ).toBeDefined();
  });

  it("says the holdings couldn't be read in place of an empty list", () => {
    renderView({ hasUnreadableHolding: true });
    expect(
      screen.getByText(RECONCILE_INVESTMENT_INPUTS_VIEW_COPY.unreadableState),
    ).toBeDefined();
  });

  it("shows the selected month", () => {
    renderView({ month: "2026-05" });
    expect(
      screen.getByLabelText(RECONCILE_MONTH_PICKER_VIEW_COPY.monthLabel)
        .textContent,
    ).toBe("2026-05");
  });

  it("leaves the card section out when there are no cards", () => {
    renderView({ cards: [] });
    expect(
      screen.queryByText(RECONCILE_CARD_INPUTS_VIEW_COPY.heading),
    ).toBeNull();
  });

  it("shows the card section when there are cards", () => {
    renderView({ cards: [{ id: "rewards", name: "Rewards Card" }] });
    expect(
      screen.getByText(RECONCILE_CARD_INPUTS_VIEW_COPY.heading),
    ).toBeDefined();
  });

  it("reports a month change", () => {
    const onMonthChange = vi.fn();
    renderView({ month: "2026-05", onMonthChange });
    fireEvent.click(
      screen.getByRole("button", {
        name: RECONCILE_MONTH_PICKER_VIEW_COPY.nextMonth,
      }),
    );
    expect(onMonthChange).toHaveBeenCalledWith("2026-06");
  });

  it("shows how the month's inputs are saving", () => {
    renderView({ saveStatus: { status: "saving" } });
    expect(
      screen.getByText(RECONCILE_SAVE_STATUS_VIEW_COPY.saving),
    ).toBeDefined();
  });

  it("reports focus leaving the inputs, so their edits can be saved", () => {
    const onInputsBlur = vi.fn();
    renderView({ onInputsBlur });
    fireEvent.blur(
      screen.getByLabelText(
        RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel({
          name: "Checking",
        }),
      ),
    );
    expect(onInputsBlur).toHaveBeenCalledOnce();
  });

  it("passes on that the figures couldn't be refreshed", () => {
    renderView({ outcome: complete, refreshFailed: true });
    expect(
      screen.getByText(RECONCILE_OUTCOME_VIEW_COPY.refreshFailed),
    ).toBeDefined();
  });

  it("passes on that there are no ledgers", () => {
    renderView({ hasNoLedgers: true, outcome: complete });
    expect(
      screen.getByText(RECONCILE_OUTCOME_VIEW_COPY.ledgersUnused),
    ).toBeDefined();
  });

  it("shows the missing inputs when the reconciliation is incomplete", () => {
    renderView({ outcome: incomplete });
    expect(
      screen.getByText(RECONCILE_MISSING_INPUTS_VIEW_COPY.heading),
    ).toBeDefined();
  });

  it("shows the recommendation when the reconciliation is complete", () => {
    renderView({ accountBalances: { a1: 500 }, outcome: complete });
    expect(screen.getByText(RECONCILE_RESULTS_VIEW_COPY.heading)).toBeDefined();
  });

  it("shows the loading message while data loads", () => {
    renderView({ isLoading: true });
    expect(screen.getByText(RECONCILE_VIEW_COPY.loading)).toBeDefined();
  });

  it("hides the missing inputs while data loads", () => {
    renderView({ isLoading: true });
    expect(
      screen.queryByText(RECONCILE_MISSING_INPUTS_VIEW_COPY.heading),
    ).toBeNull();
  });

  it("shows the load error when a subscription fails", () => {
    renderView({ hasError: true });
    expect(screen.getByRole("alert").textContent).toBe(
      RECONCILE_VIEW_COPY.loadError,
    );
  });

  it("calls onNewBill when Add bill is clicked", () => {
    const onNewBill = vi.fn();
    renderView({ onNewBill });
    fireEvent.click(screen.getByText(RECONCILE_VIEW_COPY.actionAddBill));
    expect(onNewBill).toHaveBeenCalledTimes(1);
  });

  it("does not render the Add bill button when onNewBill is undefined", () => {
    renderView({ onNewBill: undefined });
    expect(screen.queryByText(RECONCILE_VIEW_COPY.actionAddBill)).toBeNull();
  });

  describe("the balances still to enter", () => {
    it("counts one balance in the singular", () => {
      renderView();
      expect(
        screen.getByText(RECONCILE_VIEW_COPY.missingBalances({ count: 1 })),
      ).toBeDefined();
    });

    it("counts Account, card and Holding balances together", () => {
      renderView({
        outcome: {
          ...incomplete,
          missingCardIds: ["c1"],
          missingHoldingIds: ["h1"],
        },
      });
      expect(
        screen.getByText(RECONCILE_VIEW_COPY.missingBalances({ count: 3 })),
      ).toBeDefined();
    });

    it("is gone once there is a plan", () => {
      renderView({ outcome: complete });
      expect(
        screen.queryByText(RECONCILE_VIEW_COPY.missingBalances({ count: 1 })),
      ).toBeNull();
    });

    it.each([
      ["while loading", { isLoading: true }],
      ["on a load error", { hasError: true }],
      ["when a Holding can't be read", { hasUnreadableHolding: true }],
      [
        "when Holdings must be set up first",
        { outcome: { ...incomplete, holdingsNeeded: true } },
      ],
    ])("is not shown %s", (_label, props: Partial<ReconcileViewProps>) => {
      renderView(props);
      expect(
        screen.queryByText(RECONCILE_VIEW_COPY.missingBalances({ count: 1 })),
      ).toBeNull();
    });

    it("is not asked of a month that is over", () => {
      renderView({ closedMonth: makeClosedMonth(), isMonthOver: true });
      expect(
        screen.queryByText(RECONCILE_VIEW_COPY.missingBalances({ count: 1 })),
      ).toBeNull();
    });
  });

  describe("a month that is over", () => {
    it("shows the month as it closed", () => {
      renderView({ closedMonth: makeClosedMonth(), isMonthOver: true });
      expect(
        screen.getByRole("list", {
          name: RECONCILE_CLOSED_INPUTS_VIEW_COPY.expensesHeading,
        }),
      ).toBeDefined();
    });

    it("offers no inputs", () => {
      renderView({ closedMonth: makeClosedMonth(), isMonthOver: true });
      expect(screen.queryByRole("textbox")).toBeNull();
    });

    it("offers no Add bill, which would change only today's setup", () => {
      renderView({
        closedMonth: makeClosedMonth(),
        isMonthOver: true,
        onNewBill: vi.fn(),
      });
      expect(
        screen.queryByRole("button", {
          name: RECONCILE_VIEW_COPY.actionAddBill,
        }),
      ).toBeNull();
    });

    it("keeps the hidden Add bill's space, so the month arrows stay put", () => {
      renderView({
        closedMonth: makeClosedMonth(),
        isMonthOver: true,
        onNewBill: vi.fn(),
      });
      expect(
        screen
          .getByText(RECONCILE_VIEW_COPY.actionAddBill)
          .classList.contains("invisible"),
      ).toBe(true);
    });
  });
});
