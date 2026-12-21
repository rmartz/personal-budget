import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CLOSE_GOAL_DIALOG_COPY,
  CLOSED_GOAL_NOTICE_COPY,
  GOAL_PURCHASE_FORM_COPY,
  GOAL_PURCHASE_ROW_COPY,
  GOAL_PURCHASE_VIEW_COPY,
} from "@/components/goal-purchase/copy";
import type { GoalPurchaseViewProps } from "@/components/goal-purchase/GoalPurchaseView";
import { GoalPurchaseView } from "@/components/goal-purchase/GoalPurchaseView";
import { GOAL_CASH_CAP_WARNING_COPY } from "@/components/goals/copy";
import {
  EDIT_SAVINGS_GOAL_DIALOG_COPY,
  GOAL_KIND_FIELD_COPY,
} from "@/components/savings-goals";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeGoal(
  overrides: Partial<FundedSavingsGoal> = {},
): FundedSavingsGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Vacation",
    targetAmount: 3000,
    fundedAmount: 900,
    owedAmount: 0,
    priority: 1,
    kind: "multi",
    closedPeriods: [],
    purchases: [{ id: "p1", amount: 400, date: "2026-03-09" }],
    ...overrides,
  };
}

function renderView(overrides: Partial<GoalPurchaseViewProps> = {}) {
  const props: GoalPurchaseViewProps = {
    goal: makeGoal(),
    ledgerCashBalance: 5000,
    ledgerName: "Travel",
    ledgers: [{ cashCap: undefined, id: "ledger-1", name: "Travel" }],
    monthlyAllocation: 500,
    purchaseEntries: {},
    referenceDate: new Date(2026, 3, 1),
    siblingGoals: [],
    onClose: vi.fn(),
    onDeletePurchase: vi.fn(),
    onEditGoal: vi.fn(),
    onEditPurchase: vi.fn(),
    onKindChange: vi.fn(),
    onReopen: vi.fn(),
    onSubmit: vi.fn(),
    ...overrides,
  };
  const { rerender } = render(<GoalPurchaseView {...props} />);
  return {
    ...props,
    /** Shows the page again with the goal as it now stands. */
    showGoal: (goal: FundedSavingsGoal) => {
      rerender(<GoalPurchaseView {...props} goal={goal} />);
    },
  };
}

const closeButton = { name: CLOSE_GOAL_DIALOG_COPY.triggerButton };

describe("GoalPurchaseView — a single-purchase goal", () => {
  const single = makeGoal({ kind: "single", purchases: [] });

  it("records the purchase and closes the goal", () => {
    renderView({ goal: single });
    expect(
      screen.getByRole("button", {
        name: GOAL_PURCHASE_FORM_COPY.submitClosingButton,
      }),
    ).toBeDefined();
  });

  it("offers no separate close", () => {
    renderView({ goal: single });
    expect(screen.queryByRole("button", closeButton)).toBeNull();
  });

  it("can be closed by hand once reopened with a purchase", () => {
    renderView({ goal: makeGoal({ kind: "single" }) });
    expect(screen.getByRole("button", closeButton)).toBeDefined();
  });
});

describe("GoalPurchaseView — a multi-purchase goal", () => {
  it("records a purchase without closing", () => {
    renderView();
    expect(
      screen.getByRole("button", {
        name: GOAL_PURCHASE_FORM_COPY.submitButton,
      }),
    ).toBeDefined();
  });

  it("offers to close the goal", () => {
    renderView();
    expect(screen.getByRole("button", closeButton)).toBeDefined();
  });
});

describe("GoalPurchaseView — a closed goal", () => {
  const closed = makeGoal({ closedAt: "2026-03-20", fundedAmount: 400 });

  it("says when it closed", () => {
    renderView({ goal: closed });
    expect(
      screen.getByText(CLOSED_GOAL_NOTICE_COPY.closedOn("Mar 20, 2026")),
    ).toBeDefined();
  });

  it("takes no purchases", () => {
    renderView({ goal: closed });
    expect(
      screen.queryByLabelText(GOAL_PURCHASE_FORM_COPY.amountLabel),
    ).toBeNull();
  });

  it("offers no kind toggle", () => {
    renderView({ goal: closed });
    expect(
      screen.queryByRole("button", { name: GOAL_KIND_FIELD_COPY.multiOption }),
    ).toBeNull();
  });

  it("offers no close", () => {
    renderView({ goal: closed });
    expect(screen.queryByRole("button", closeButton)).toBeNull();
  });

  it("offers no goal edit", () => {
    renderView({ goal: closed });
    expect(
      screen.queryByRole("button", {
        name: EDIT_SAVINGS_GOAL_DIALOG_COPY.editGoalButton,
      }),
    ).toBeNull();
  });

  it("reopens on request", async () => {
    const { onReopen } = renderView({ goal: closed });
    fireEvent.click(
      screen.getByRole("button", {
        name: CLOSED_GOAL_NOTICE_COPY.reopenButton,
      }),
    );
    await waitFor(() => {
      expect(onReopen).toHaveBeenCalledOnce();
    });
  });
});

describe("GoalPurchaseView — switching kind", () => {
  it("offers the kind toggle once reopened", () => {
    const { showGoal } = renderView({
      goal: makeGoal({ closedAt: "2026-03-20", kind: "single", purchases: [] }),
    });
    showGoal(makeGoal({ kind: "single", purchases: [] }));
    expect(
      screen.getByRole("button", { name: GOAL_KIND_FIELD_COPY.multiOption }),
    ).toBeDefined();
  });

  it("saves the chosen kind", async () => {
    const { onKindChange } = renderView({
      goal: makeGoal({ kind: "single", purchases: [] }),
    });
    fireEvent.click(
      screen.getByRole("button", { name: GOAL_KIND_FIELD_COPY.multiOption }),
    );
    await waitFor(() => {
      expect(onKindChange).toHaveBeenCalledWith("multi");
    });
  });

  it("sits in the purchase card, under its heading", () => {
    renderView({ goal: makeGoal({ kind: "single", purchases: [] }) });
    const heading = screen.getByText(GOAL_PURCHASE_FORM_COPY.title);
    const toggle = screen.getByRole("group", {
      name: GOAL_KIND_FIELD_COPY.label,
    });
    expect(heading.compareDocumentPosition(toggle)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(
      toggle.compareDocumentPosition(
        screen.getByLabelText(GOAL_PURCHASE_FORM_COPY.amountLabel),
      ),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("hides the kind once the goal has a purchase", () => {
    renderView();
    expect(
      screen.queryByRole("group", { name: GOAL_KIND_FIELD_COPY.label }),
    ).toBeNull();
  });

  it("hides the kind on a budget", () => {
    renderView({ goal: makeGoal({ purchases: [], refills: true }) });
    expect(
      screen.queryByRole("group", { name: GOAL_KIND_FIELD_COPY.label }),
    ).toBeNull();
  });

  it("shows an error when the kind is not saved", async () => {
    renderView({
      goal: makeGoal({ kind: "single", purchases: [] }),
      onKindChange: vi.fn().mockRejectedValue(new Error("offline")),
    });
    fireEvent.click(
      screen.getByRole("button", { name: GOAL_KIND_FIELD_COPY.multiOption }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      GOAL_PURCHASE_VIEW_COPY.kindError,
    );
  });
});

describe("GoalPurchaseView — purchase edits", () => {
  function renderWithExpense(closedAt?: string) {
    renderView({
      goal: makeGoal({
        ...(closedAt !== undefined ? { closedAt } : {}),
        purchases: [
          { id: "p1", amount: 400, date: "2026-03-09", transactionId: "tx-1" },
        ],
      }),
      purchaseEntries: {
        "tx-1": {
          amount: 400,
          date: "2026-03-09",
          description: "Hotel",
        },
      },
    });
  }
  const editHotel = { name: GOAL_PURCHASE_ROW_COPY.editButtonLabel("Hotel") };

  it("are offered on an open goal", () => {
    renderWithExpense();
    expect(screen.getByRole("button", editHotel)).toBeDefined();
  });

  it("are not offered on a closed goal", () => {
    renderWithExpense("2026-03-20");
    expect(screen.queryByRole("button", editHotel)).toBeNull();
  });
});

describe("GoalPurchaseView — a target above the ledger's cash cap", () => {
  const warning = GOAL_CASH_CAP_WARNING_COPY.label("$500.00");

  it("warns on an open goal", () => {
    renderView({ ledgerCashCap: 500 });
    expect(screen.queryByText(warning)).not.toBeNull();
  });

  it("doesn't warn on a closed goal", () => {
    renderView({
      goal: makeGoal({ closedAt: "2026-03-10" }),
      ledgerCashCap: 500,
    });
    expect(screen.queryByText(warning)).toBeNull();
  });
});
