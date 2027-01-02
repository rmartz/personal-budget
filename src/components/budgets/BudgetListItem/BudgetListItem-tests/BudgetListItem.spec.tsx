import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BUDGET_DIALOG_COPY } from "@/components/budgets/BudgetDialog";
import {
  BUDGET_LIST_ITEM_COPY,
  BudgetListItem,
  BudgetListItemView,
} from "@/components/budgets/BudgetListItem";
import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import { removeNarrowCopies } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

stubSwipeActionsWidth(160);
afterEach(cleanup);

function makeBudget(overrides: Partial<FundedBudget> = {}): FundedBudget {
  return {
    id: "eating-out",
    ledgerId: "ledger-1",
    name: "Eating Out",
    targetAmount: 300,
    monthlyAmount: 60,
    priority: 2,
    refills: true,
    createdAt: "2026-01-01",
    closedPeriods: [],
    purchases: [],
    // $500 collected in all, $60 of it for April; the row shows March.
    collected: [{ amount: 60, month: "2026-04" }],
    fundedAmount: 500,
    owedAmount: 0,
    ...overrides,
  };
}

function renderRow(
  budget: FundedBudget,
  spentAmount: number,
  cashCap?: number,
  spentThisMonthAmount = 0,
) {
  render(
    <table>
      <tbody>
        <BudgetListItemView
          swipe={CLOSED_SWIPE}
          budget={budget}
          ledger={
            cashCap === undefined ? undefined : { cashCap, name: "Dining" }
          }
          spentAmount={spentAmount}
          spentThisMonthAmount={spentThisMonthAmount}
          month="2026-03"
          rank={1}
          deleteDialogOpen={false}
          editDialogOpen={false}
          onDeleteDialogOpenChange={vi.fn()}
          onEditDialogOpenChange={vi.fn()}
          onDeleteConfirm={vi.fn()}
          onEdit={vi.fn()}
        />
      </tbody>
    </table>,
  );
  // These specs read the wide layout; the narrow one has its own spec.
  removeNarrowCopies();
}

describe("BudgetListItemView", () => {
  it("shows what it can spend now", () => {
    renderRow(makeBudget(), 320);
    expect(screen.getByText("$120.00")).toBeDefined();
  });

  it("shows what it carried over, not what is left of it (#1451)", () => {
    // $100 for March and $60 for April, $370 spent, $120 of it this month:
    // all of March's allowance, then $20 of the $90 carried over.
    const budget = makeBudget({
      collected: [
        { amount: 100, month: "2026-03" },
        { amount: 60, month: "2026-04" },
      ],
    });
    renderRow(budget, 370, undefined, 120);
    expect(
      screen.getByText(
        BUDGET_LIST_ITEM_COPY.carriedOverLabel({ amount: "$90.00" }),
      ),
    ).toBeDefined();
  });

  it("says a cap below what it carried over applies next month (#1398)", () => {
    renderRow(makeBudget({ targetAmount: 50 }), 320, undefined, 70);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.capAppliesOn({ day: "Apr 1" })),
    ).toBeDefined();
  });

  it("shows nothing carried over when it carried nothing", () => {
    // $440 spent of $500: only April's $60 is left, collecting.
    renderRow(makeBudget(), 440);
    expect(screen.queryByText(/carried over/)).toBeNull();
  });

  it("shows what it is collecting for next month", () => {
    renderRow(makeBudget(), 320);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.collectingLabel("$60.00")),
    ).toBeDefined();
  });

  it("shows its monthly amount", () => {
    renderRow(makeBudget(), 320);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.monthlyLabel("$60.00")),
    ).toBeDefined();
  });

  it("shows its cap", () => {
    renderRow(makeBudget(), 320);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.capLabel("$300.00")),
    ).toBeDefined();
  });

  it("shows next month net of its spending ahead", () => {
    // $20 held of the $60 collected: $40 spent ahead, so next month has $20.
    renderRow(makeBudget(), 480);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.collectingLabel("$20.00")),
    ).toBeDefined();
  });

  it("explains a reduced next month, without a warning", () => {
    renderRow(makeBudget(), 480);
    expect(
      screen.getByText(
        BUDGET_LIST_ITEM_COPY.spentAheadHint("$60.00", "$40.00"),
      ),
    ).toBeDefined();
  });

  it("takes its spending ahead out of next month's bar", () => {
    renderRow(makeBudget(), 470);
    expect(screen.getByTestId("bar-owed").style.width).toBe("50%");
  });

  it("draws its spending ahead in grey, not a goal's amber", () => {
    renderRow(makeBudget(), 470);
    expect(
      screen
        .getByTestId("bar-owed")
        .classList.contains("bg-muted-foreground/60"),
    ).toBe(true);
  });

  it("fills its bar once it has collected next month's amount", () => {
    // $180 held, well under its $300 cap, but all $60 collected.
    renderRow(makeBudget(), 320);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe(
      BUDGET_LIST_ITEM_COPY.monthlyValueText(100, "$60.00"),
    );
  });

  it("names itself a budget to screen readers", () => {
    renderRow(makeBudget(), 0);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.screenReaderPrefix.trim()),
    ).toBeDefined();
  });

  it("says it is uncapped when it has no cap (#1082)", () => {
    renderRow(makeBudget({ targetAmount: undefined }), 0);
    expect(screen.getByText(BUDGET_LIST_ITEM_COPY.uncappedLabel)).toBeDefined();
  });

  it("measures a budget with no cap against its monthly amount", () => {
    // $1,000 held, far past any cap it might have had; $60 of its $120 a
    // month collected.
    renderRow(
      makeBudget({
        fundedAmount: 1000,
        monthlyAmount: 120,
        targetAmount: undefined,
      }),
      0,
    );
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe(
      BUDGET_LIST_ITEM_COPY.monthlyValueText(50, "$120.00"),
    );
  });

  it("shows no cash cap notice for a budget with no cap", () => {
    renderRow(makeBudget({ targetAmount: undefined }), 0, 500);
    expect(
      screen.queryByText(GOAL_CASH_CAP_WARNING_COPY.label("$500.00")),
    ).toBeNull();
  });

  it("shows the cash cap notice when its cap is above the cash cap", () => {
    renderRow(makeBudget({ targetAmount: 600 }), 0, 500);
    expect(
      screen.getByText(GOAL_CASH_CAP_WARNING_COPY.label("$500.00")),
    ).toBeDefined();
  });
});

describe("BudgetListItemView — its delete dialog (#1068)", () => {
  function renderDeleteDialog(removedOutright: boolean) {
    render(
      <table>
        <tbody>
          <BudgetListItemView
            swipe={CLOSED_SWIPE}
            budget={makeBudget()}
            spentAmount={0}
            spentThisMonthAmount={0}
            removedOutright={removedOutright}
            month="2026-03"
            rank={1}
            deleteDialogOpen
            editDialogOpen={false}
            onDeleteDialogOpenChange={vi.fn()}
            onEditDialogOpenChange={vi.fn()}
            onDeleteConfirm={vi.fn()}
            onEdit={vi.fn()}
          />
        </tbody>
      </table>,
    );
  }

  it("says a budget nothing names is removed as if it never existed", () => {
    renderDeleteDialog(true);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.deleteUnusedDescription),
    ).toBeDefined();
  });

  it("says where a used budget's money goes", () => {
    renderDeleteDialog(false);
    expect(
      screen.getByText(BUDGET_LIST_ITEM_COPY.deleteConfirmDescription),
    ).toBeDefined();
  });
});

describe("BudgetListItem — on a touch screen", () => {
  function renderItem() {
    render(
      <table>
        <tbody>
          <BudgetListItem
            swipe={CLOSED_SWIPE}
            budget={makeBudget()}
            rank={1}
            spentAmount={0}
            spentThisMonthAmount={0}
            onDelete={vi.fn()}
            onEdit={vi.fn().mockResolvedValue(undefined)}
          />
        </tbody>
      </table>,
    );
  }

  it("swipes to Edit, which opens Edit budget", async () => {
    renderItem();
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(await screen.findByText(BUDGET_DIALOG_COPY.editTitle)).toBeDefined();
  });

  it("swipes to Delete, which asks first", async () => {
    renderItem();
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(
      await screen.findByText(BUDGET_LIST_ITEM_COPY.deleteConfirmTitle),
    ).toBeDefined();
  });

  it("hides its own Edit button, keeping it for the keyboard", () => {
    renderItem();
    expect(
      screen.getByRole("button", {
        name: BUDGET_LIST_ITEM_COPY.editAriaLabel({ name: "Eating Out" }),
      }).className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("shows its bar and amounts under its name in a narrow card (#1262)", () => {
    renderItem();
    const details = document.querySelector("[data-budget-narrow-details]");
    expect(details?.querySelector("[data-budget-left-narrow]")).not.toBeNull();
    expect(details?.textContent).toContain(
      BUDGET_LIST_ITEM_COPY.monthlyLabel("$60.00"),
    );
    expect(details?.textContent).toContain(
      BUDGET_LIST_ITEM_COPY.capLabel("$300.00"),
    );
  });
});
