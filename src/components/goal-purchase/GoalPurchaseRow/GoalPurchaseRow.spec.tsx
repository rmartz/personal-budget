import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_ROW_COPY as COPY } from "@/components/goal-purchase/copy";
import {
  GoalPurchaseRow,
  type PurchaseEntry,
} from "@/components/goal-purchase/GoalPurchaseRow";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import type { SavingsGoalPurchase } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const PURCHASE: SavingsGoalPurchase = {
  id: "p1",
  amount: 400,
  date: "2026-03-09",
  transactionId: "tx-1",
};
const ENTRY: PurchaseEntry = { description: "Airfare", notes: "Seat 14A" };

function renderRow(entry: PurchaseEntry | undefined) {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(
    <ul>
      <GoalPurchaseRow
        purchase={PURCHASE}
        entry={entry}
        onEdit={onEdit}
        onDelete={onDelete}
        swipe={{ onOpenChange: vi.fn(), open: false }}
      />
    </ul>,
  );
  return { onEdit, onDelete };
}

describe("GoalPurchaseRow", () => {
  it("edits the purchase with its ledger entry", () => {
    const { onEdit } = renderRow(ENTRY);
    fireEvent.click(
      screen.getByRole("button", { name: COPY.editButtonLabel("Airfare") }),
    );
    expect(onEdit).toHaveBeenCalledWith(PURCHASE, ENTRY);
  });

  it("deletes the purchase with its ledger entry", () => {
    const { onDelete } = renderRow(ENTRY);
    fireEvent.click(
      screen.getByRole("button", { name: COPY.deleteButtonLabel("Airfare") }),
    );
    expect(onDelete).toHaveBeenCalledWith(PURCHASE, ENTRY);
  });

  it("offers no actions when the purchase's expense wasn't found", () => {
    renderRow(undefined);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("renders a standalone purchase outside a list", () => {
    render(
      <GoalPurchaseRow
        purchase={PURCHASE}
        entry={ENTRY}
        standalone
        swipe={{ onOpenChange: vi.fn(), open: false }}
      />,
    );
    expect(screen.queryByRole("listitem")).toBeNull();
  });
});

describe("GoalPurchaseRow — row actions on touch screens", () => {
  it("hides the edit and delete buttons on touch screens, which swipe instead", () => {
    renderRow(ENTRY);
    expect(
      screen.getByRole("button", { name: COPY.editButtonLabel("Airfare") })
        .className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
    expect(
      screen.getByRole("button", { name: COPY.deleteButtonLabel("Airfare") })
        .className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("edits the purchase from the swipe's Edit", () => {
    const { onEdit } = renderRow(ENTRY);
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(onEdit).toHaveBeenCalledWith(PURCHASE, ENTRY);
  });

  it("deletes the purchase from the swipe's Delete", () => {
    const { onDelete } = renderRow(ENTRY);
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDelete).toHaveBeenCalledWith(PURCHASE, ENTRY);
  });

  it("offers no swipe actions when the purchase's expense wasn't found", () => {
    renderRow(undefined);
    expect(
      document.querySelector("[data-swipe-actions]")?.children.length,
    ).toBe(0);
  });

  it("offers no swipe actions for a goal whose purchases can't change", () => {
    render(
      <GoalPurchaseRow
        purchase={PURCHASE}
        entry={ENTRY}
        standalone
        swipe={{ onOpenChange: vi.fn(), open: false }}
      />,
    );
    expect(
      document.querySelector("[data-swipe-actions]")?.children.length,
    ).toBe(0);
  });
});
