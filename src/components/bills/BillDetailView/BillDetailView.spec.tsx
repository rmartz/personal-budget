import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BILL_DETAIL_VIEW_COPY as COPY,
  BillDetailView,
  type BillDetailViewProps,
} from "@/components/bills/BillDetailView";
import { BILL_SUMMARY_COPY } from "@/components/bills/BillSummary";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { makeBillHistory } from "@/lib/bills/bill-tests/entry-fixtures";

afterEach(cleanup);

const [upcoming] = makeBillHistory().payments;

function paymentRow(day: string): HTMLElement {
  const row = screen
    .getAllByRole("listitem")
    .find(({ textContent }) => textContent.startsWith(day));
  if (row === undefined) throw new Error(`No payment on ${day}`);
  return row;
}

function renderView(props: Partial<BillDetailViewProps> = {}) {
  const actions = {
    onDelete: vi.fn(),
    onEdit: vi.fn(),
    onEditPayment: vi.fn(),
    onSkipPayment: vi.fn(),
  };
  render(
    <BillDetailView
      accounts={[]}
      cards={[]}
      history={makeBillHistory()}
      {...actions}
      {...props}
    />,
  );
  return actions;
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

  // Each row's text ends in its hidden swipe actions.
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
          `^Mar 3, 2027${COPY.scheduledMarker}${COPY.estimatedMarker}.*\\$600\\.00`,
        ),
      ),
      expect.stringMatching(/^Sep 3, 2026\$585\.50/),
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

  it("deletes the Bill", () => {
    const { onDelete } = renderView();
    fireEvent.click(screen.getByRole("button", { name: COPY.deleteButton }));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("edits the payment whose button is chosen", () => {
    const { onEditPayment } = renderView();
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.editPaymentAriaLabel({ day: "Mar 3, 2027" }),
      }),
    );
    expect(onEditPayment).toHaveBeenCalledExactlyOnceWith(upcoming);
  });

  it("skips the payment whose button is chosen", () => {
    const { onSkipPayment } = renderView();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_TRANSACTION_LIST_COPY.skipAriaLabel({
          description: "Mar 3, 2027",
        }),
      }),
    );
    expect(onSkipPayment).toHaveBeenCalledExactlyOnceWith(upcoming);
  });

  it("edits a payment by swiping its row", () => {
    const { onEditPayment } = renderView();
    fireEvent.click(
      getSwipeAction(SWIPE_REVEAL_COPY.editAction, paymentRow("Mar 3, 2027")),
    );
    expect(onEditPayment).toHaveBeenCalledExactlyOnceWith(upcoming);
  });

  it("skips a payment by swiping its row", () => {
    const { onSkipPayment } = renderView();
    fireEvent.click(
      getSwipeAction(
        LEDGER_TRANSACTION_LIST_COPY.skipBillPaymentButton,
        paymentRow("Mar 3, 2027"),
      ),
    );
    expect(onSkipPayment).toHaveBeenCalledExactlyOnceWith(upcoming);
  });

  // On the button itself, so it shows there while it holds keyboard focus.
  it.each([
    ["Edit", COPY.editPaymentAriaLabel({ day: "Mar 3, 2027" })],
    [
      "Skip",
      LEDGER_TRANSACTION_LIST_COPY.skipAriaLabel({
        description: "Mar 3, 2027",
      }),
    ],
  ])("hides a payment's %s button on touch screens", (_action, name) => {
    renderView();
    expect(screen.getByRole("button", { name }).className).toContain(
      HIDDEN_ON_TOUCH_SCREENS,
    );
  });

  it("offers no payment edit until its Ledger is read", () => {
    renderView({ onEditPayment: undefined });
    expect(
      screen.queryByRole("button", {
        name: COPY.editPaymentAriaLabel({ day: "Mar 3, 2027" }),
      }),
    ).toBeNull();
  });

  it("says when its Ledger failed to load", () => {
    renderView({ hasLedgerError: true, onEditPayment: undefined });
    expect(screen.getByRole("alert").textContent).toBe(COPY.paymentsReadOnly);
  });

  it("mentions no payments to edit when the Bill has none", () => {
    renderView({
      hasLedgerError: true,
      history: { ...makeBillHistory(), payments: [] },
    });
    expect(screen.queryByRole("alert")).toBeNull();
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
    expect(
      screen
        .getAllByRole("link", { name: COPY.backLink })
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/bills", "/bills"]);
  });
});
