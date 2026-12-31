import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BILL_DETAIL_VIEW_COPY as COPY,
  BillDetailView,
  type BillDetailViewProps,
} from "@/components/bills/BillDetailView";
import { BILL_SUMMARY_COPY } from "@/components/bills/BillSummary";
import { PAGE_BREADCRUMB_COPY } from "@/components/breadcrumb/PageBreadcrumb";
import { makeBillHistory } from "@/lib/bills/bill-tests/entry-fixtures";

afterEach(cleanup);

function renderView(props: Partial<BillDetailViewProps> = {}) {
  const onEdit = vi.fn();
  render(
    <BillDetailView
      accounts={[]}
      cards={[]}
      history={makeBillHistory()}
      onEdit={onEdit}
      {...props}
    />,
  );
  return { onEdit };
}

describe("BillDetailView", () => {
  it("shows the Bill's name", () => {
    renderView();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Car Insurance",
    );
  });

  it("links to its Ledger's Bills", () => {
    renderView();
    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/ledgers/home?tab=bills");
  });

  it("shows what its row shows", () => {
    renderView();
    expect(
      screen.getByText(BILL_SUMMARY_COPY.setAside({ amount: "$400.00" })),
    ).toBeDefined();
  });

  it("lists its payments, marking estimates and those to come", () => {
    renderView();
    expect(
      screen
        .getAllByRole("listitem")
        .slice(-2)
        .map(({ textContent }) => textContent),
    ).toEqual([
      expect.stringMatching(
        new RegExp(
          `^Mar 3, 2027${COPY.scheduledMarker}${COPY.estimatedMarker}.*\\$600\\.00$`,
        ),
      ),
      "Sep 3, 2026$585.50",
    ]);
  });

  it("says when there are no payments", () => {
    renderView({ history: { ...makeBillHistory(), payments: [] } });
    expect(screen.getByText(COPY.noPayments)).toBeDefined();
  });

  it("edits the Bill", () => {
    const { onEdit } = renderView();
    fireEvent.click(screen.getByRole("button", { name: COPY.editButton }));
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it("says it is loading", () => {
    renderView({ history: undefined, isLoading: true });
    expect(screen.getByText(COPY.loading)).toBeDefined();
  });

  it("says when it failed to load", () => {
    renderView({ hasError: true, history: undefined });
    expect(screen.getByRole("alert").textContent).toBe(COPY.loadError);
  });

  it("says when there is no such Bill, with a way back", () => {
    renderView({ history: undefined });
    expect(screen.getByText(COPY.notFoundTitle)).toBeDefined();
    // The breadcrumb's arrow has the short name, and the button the full one.
    for (const name of [
      PAGE_BREADCRUMB_COPY.backLabel(COPY.breadcrumbParent),
      COPY.backLink,
    ]) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(
        "/bills",
      );
    }
  });
});
