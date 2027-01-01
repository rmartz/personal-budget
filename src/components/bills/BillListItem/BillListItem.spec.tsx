import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BILL_DELETE_DIALOG_COPY } from "@/components/bills/BillDeleteDialog";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { BILL_DUE_LINE_COPY } from "@/components/bills/BillDueLine";
import {
  BILL_LIST_ITEM_COPY,
  BillListItem,
} from "@/components/bills/BillListItem";
import { BILL_FUNDING_COPY } from "@/components/bills/copy";
import { renderWideLayout } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import { SWIPE_REVEAL_COPY } from "@/components/swipe-reveal/SwipeReveal";
import { CLOSED_SWIPE } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/closed-swipe";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

stubSwipeActionsWidth(160);
// Whether a due day shows its year is told from today.
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-10T12:00:00"), toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function makeBill(overrides: Partial<FundedBudget> = {}): FundedBudget {
  return {
    id: "insurance",
    ledgerId: "ledger-1",
    name: "Car Insurance",
    priority: 1,
    refills: true,
    cadence: { anchorOn: "2027-03-03", every: 6, unit: "month" },
    periodAmount: 600,
    bill: { isFixed: true, nextDueOn: "2027-03-03" },
    createdAt: "2027-01-01",
    closedPeriods: [],
    purchases: [],
    fundedAmount: 400,
    owedAmount: 0,
    ...overrides,
  };
}

function makeFacts(overrides: Partial<BillRowFacts> = {}): BillRowFacts {
  return {
    collectingAmount: 100,
    editedUpcomingCount: 0,
    heldAmount: 400,
    heldBeforeAmount: 400,
    projectedFromAmount: 400,
    nextPayment: { amount: 600, dueOn: "2027-03-03", estimated: false },
    overdraws: false,
    paidThisMonthAmount: 0,
    ...overrides,
  };
}

function renderRow(
  facts: BillRowFacts,
  onDelete = vi.fn(),
  bill: FundedBudget = makeBill(),
) {
  renderWideLayout(
    <table>
      <tbody>
        <BillListItem
          bill={bill}
          facts={facts}
          hintMonth="2027-02"
          rank={1}
          swipe={CLOSED_SWIPE}
          accounts={[]}
          cards={[]}
          onDelete={onDelete}
          onEdit={vi.fn(() => Promise.resolve())}
        />
      </tbody>
    </table>,
  );
}

describe("BillListItem", () => {
  it("shows its next payment", () => {
    renderRow(makeFacts());
    expect(
      screen.getByText(
        BILL_DUE_LINE_COPY.dueLabel({ amount: "$600.00", day: "Mar 3" }),
      ),
    ).toBeDefined();
  });

  it("shows what it has set aside", () => {
    renderRow(makeFacts());
    expect(screen.getByText("$400.00")).toBeDefined();
  });

  it("shows what it is collecting for next month", () => {
    renderRow(makeFacts());
    expect(
      screen.getByText(
        BILL_LIST_ITEM_COPY.collectingLabel({
          amount: "$100.00",
          month: "March",
        }),
      ),
    ).toBeDefined();
  });

  it("says nothing of collecting before anything is collected ahead", () => {
    renderRow(makeFacts({ collectingAmount: 0 }));
    expect(
      screen.queryByText(
        BILL_LIST_ITEM_COPY.collectingLabel({
          amount: "$0.00",
          month: "March",
        }),
      ),
    ).toBeNull();
  });

  it("shows how often it repeats", () => {
    renderRow(makeFacts());
    expect(
      screen.getByText(BILL_DIALOG_COPY.repeatOptions.halfYear),
    ).toBeDefined();
  });

  // $200 still to collect over February and March.
  it("shows what it collects a month", () => {
    renderRow(makeFacts());
    expect(
      screen.getByText(BILL_FUNDING_COPY.aboutMonthly({ amount: "$100" })),
    ).toBeDefined();
  });

  it("still shows how often a monthly Bill repeats, without its amount again", () => {
    renderRow(
      makeFacts({
        nextPayment: { amount: 600, dueOn: "2027-03-03", estimated: false },
      }),
      vi.fn(),
      makeBill({
        cadence: { anchorOn: "2027-03-03", every: 1, unit: "month" },
      }),
    );
    // The line's whole box: no empty element is left to make a gap.
    expect(
      screen.getByText(BILL_DIALOG_COPY.repeatOptions.month).parentElement
        ?.children,
    ).toHaveLength(1);
  });

  it("marks an estimated payment", () => {
    renderRow(
      makeFacts({
        nextPayment: { amount: 600, dueOn: "2027-03-03", estimated: true },
      }),
    );
    expect(
      screen.getByText(
        BILL_DUE_LINE_COPY.estimatedDueLabel({
          amount: "$600.00",
          day: "Mar 3",
        }),
      ),
    ).toBeDefined();
  });

  it("stays neutral when the payment leaves the Ledger's cash above zero", () => {
    renderRow(makeFacts());
    expect(document.querySelector("[data-icon='warning']")).toBeNull();
  });

  it("warns when the payment would take the Ledger's cash below zero", () => {
    renderRow(makeFacts({ overdraws: true }));
    expect(document.querySelector("[data-icon='warning']")).not.toBeNull();
  });

  it("swipes to Edit, which opens Edit Bill with its settings", async () => {
    renderRow(makeFacts());
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(await screen.findByText(BILL_DIALOG_COPY.editTitle)).toBeDefined();
    expect(screen.getByDisplayValue("Car Insurance")).toBeDefined();
  });

  it("deletes only after its confirmation", async () => {
    const onDelete = vi.fn();
    renderRow(makeFacts(), onDelete);
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(
      await screen.findByRole("button", {
        name: BILL_DELETE_DIALOG_COPY.confirmButton,
      }),
    );
    expect(onDelete).toHaveBeenCalledWith("insurance");
  });

  it("deletes from Edit Bill, which then closes", async () => {
    const onDelete = vi.fn();
    renderRow(makeFacts(), onDelete);
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    fireEvent.click(
      await screen.findByRole("button", {
        name: BILL_DIALOG_COPY.deleteButton,
      }),
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: BILL_DELETE_DIALOG_COPY.confirmButton,
      }),
    );
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("insurance");
    await waitFor(() => {
      expect(screen.queryByText(BILL_DIALOG_COPY.editTitle)).toBeNull();
    });
  });
});
