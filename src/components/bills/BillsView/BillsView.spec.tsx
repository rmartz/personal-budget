import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BILLS_VIEW_COPY as COPY,
  BillsView,
  type BillsViewProps,
} from "@/components/bills/BillsView";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

stubSwipeActionsWidth(160);
afterEach(cleanup);

const insurance = makeBillEntry();
const rent = makeBillEntry({ bill: { id: "rent", name: "Rent" } });
const vet = makeBillEntry({
  bill: { id: "vet", ledgerId: "pets", name: "Vet Plan" },
  ledgerName: "Pets",
});

function renderView(props: Partial<BillsViewProps> = {}) {
  const handlers = { onAdd: vi.fn(), onDelete: vi.fn(), onEdit: vi.fn() };
  render(
    <BillsView
      accounts={[]}
      bills={[insurance, rent, vet]}
      cards={[]}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

function linksIn(list: string) {
  return [
    ...screen.getByRole("list", { name: list }).querySelectorAll("a"),
  ].map((link) => link.getAttribute("href"));
}

describe("BillsView", () => {
  it("groups the Bills by Ledger, each linked to its page", () => {
    renderView();
    expect([linksIn("Home"), linksIn("Pets")]).toEqual([
      ["/bills/insurance", "/bills/rent"],
      ["/bills/vet"],
    ]);
  });

  it("links each Ledger's heading to its page", () => {
    renderView();
    expect(
      screen.getByRole("link", { name: "Pets" }).getAttribute("href"),
    ).toBe("/ledgers/pets");
  });

  it.each([
    ["Edit", "onEdit", COPY.editAriaLabel({ name: "Rent" })],
    ["Delete", "onDelete", COPY.deleteAriaLabel({ name: "Rent" })],
  ] as const)("%s names the row's Bill", (_name, handler, label) => {
    const handlers = renderView();
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(handlers[handler]).toHaveBeenCalledExactlyOnceWith(rent);
  });

  it("adds a Bill", () => {
    const { onAdd } = renderView();
    fireEvent.click(screen.getByRole("button", { name: COPY.addButton }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it("offers no Add with no Ledger to add to", () => {
    renderView({ bills: [], onAdd: undefined });
    expect(screen.queryByRole("button", { name: COPY.addButton })).toBeNull();
  });

  it("says when there are no Bills", () => {
    renderView({ bills: [] });
    expect(screen.getByText(COPY.emptyState)).toBeDefined();
  });

  it("doesn't say there are none while they load", () => {
    renderView({ bills: [], isLoading: true });
    expect(screen.queryByText(COPY.emptyState)).toBeNull();
    expect(screen.getByText(COPY.loading)).toBeDefined();
  });

  it("says when they failed to load", () => {
    renderView({ bills: [], hasError: true });
    expect(screen.getByRole("alert").textContent).toBe(COPY.loadError);
  });
});
