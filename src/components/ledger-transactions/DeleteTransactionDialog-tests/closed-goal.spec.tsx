import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";
import type { ClosedGoalPurchase } from "@/components/ledger-transactions/DeleteTransactionDialog";
import { DeleteTransactionDialog } from "@/components/ledger-transactions/DeleteTransactionDialog";

afterEach(cleanup);

function renderFor(purchase: ClosedGoalPurchase, onConfirm = vi.fn()) {
  render(
    <DeleteTransactionDialog
      goalName="Concert"
      closedGoalPurchase={purchase}
      open
      onConfirm={onConfirm}
      onOpenChange={vi.fn()}
    />,
  );
  return onConfirm;
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("DeleteTransactionDialog — the purchase that completed its goal", () => {
  it("says the expense completed the goal", () => {
    renderFor("closing");
    expect(
      screen.getByText(COPY.deleteClosingPurchaseDescription("Concert")),
    ).toBeDefined();
  });

  it("reopens the goal", () => {
    const onConfirm = renderFor("closing");
    click(COPY.deleteReopenGoalButton);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("reopen");
  });

  it("deletes the goal", () => {
    const onConfirm = renderFor("closing");
    click(COPY.deleteGoalButton);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("delete-goal");
  });

  it("offers no plain delete", () => {
    renderFor("closing");
    expect(
      screen.queryByRole("button", { name: COPY.deleteConfirmButton }),
    ).toBeNull();
  });
});

describe("DeleteTransactionDialog — another purchase of a completed goal", () => {
  it("says the expense is one of the goal's purchases", () => {
    renderFor("other");
    expect(
      screen.getByText(COPY.deleteClosedGoalPurchaseDescription("Concert")),
    ).toBeDefined();
  });

  it("keeps the goal completed", () => {
    const onConfirm = renderFor("other");
    click(COPY.deleteKeepGoalClosedButton);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("keep-closed");
  });

  it("reopens the goal", () => {
    const onConfirm = renderFor("other");
    click(COPY.deleteReopenGoalButton);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("reopen");
  });

  it("offers no goal delete", () => {
    renderFor("other");
    expect(
      screen.queryByRole("button", { name: COPY.deleteGoalButton }),
    ).toBeNull();
  });
});
