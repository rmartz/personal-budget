import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  RECONCILE_BILLS_VIEW_COPY as COPY,
  ReconcileBillsView,
  type ReconcileBillsViewProps,
} from "@/components/reconcile/ReconcileBillsView";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

/** Electric, paid and still at its Bill's $120 estimate. */
const paidEstimate: PlacedBillPayment = {
  ...makeBillPayment({
    amount: 120,
    billId: "electric",
    date: "2027-01-20",
    estimated: true,
    id: "electric_2027-01-20",
    name: "Electric",
  }),
  accountId: "checking",
  isBalanceOutdated: false,
  isPaid: true,
  isPaidByEntryDay: false,
};

function viewOf(
  payments: PlacedBillPayment[],
  props: Partial<ReconcileBillsViewProps> = {},
) {
  return (
    <ReconcileBillsView
      bills={[
        {
          billId: "electric",
          isBillDeleted: false,
          ledgerName: "Home",
          name: "Electric",
          payments,
        },
      ]}
      onAmountChange={vi.fn()}
      onLeave={vi.fn()}
      onPaidChange={vi.fn()}
      onRetry={vi.fn()}
      {...props}
    />
  );
}

const note = () => screen.queryByText(COPY.costNeeded);
const confirmButton = (day = "Jan 20") =>
  screen.getByRole("button", {
    name: COPY.costConfirmAriaLabel({
      amount: "$120.00",
      day,
      name: "Electric",
    }),
  });

describe("ReconcileBillsView — a paid Bill's actual cost (#1375)", () => {
  it("asks for it while the payment is at its Bill's estimate", () => {
    render(viewOf([paidEstimate]));
    expect(note()?.className).toContain("text-amber-700");
  });

  it("asks for it when the day the balance was entered made it paid", () => {
    render(viewOf([{ ...paidEstimate, isPaidByEntryDay: true }]));
    expect(note()).not.toBeNull();
  });

  it.each([
    ["one that isn't paid", { isPaid: false }],
    ["one with its cost entered", { estimated: false }],
    // A Bill made fixed later keeps the mark on its posted payments.
    ["a fixed-cost Bill", { isFixed: true }],
  ])("doesn't ask for %s", (_name, fields) => {
    render(viewOf([{ ...paidEstimate, ...fields }]));
    expect(note()).toBeNull();
  });

  it("stops asking once the amount is edited, before it saves", () => {
    render(
      viewOf([paidEstimate], { editedAmounts: { [paidEstimate.id]: 120 } }),
    );
    expect(note()).toBeNull();
  });

  it("asks only under the due date still at its estimate", () => {
    render(
      viewOf([
        { ...paidEstimate, estimated: false },
        { ...paidEstimate, date: "2027-01-27", id: "second" },
      ]),
    );
    expect(confirmButton("Jan 27")).toBeDefined();
    expect(screen.getAllByText(COPY.costNeeded)).toHaveLength(1);
  });

  it("saves the estimate as the actual cost at once when confirmed", () => {
    const onAmountChange = vi.fn();
    const onLeave = vi.fn();
    render(viewOf([paidEstimate], { onAmountChange, onLeave }));
    fireEvent.click(confirmButton());
    expect(onAmountChange).toHaveBeenCalledExactlyOnceWith(paidEstimate, 120);
    expect(onLeave).toHaveBeenCalledExactlyOnceWith(paidEstimate.id);
    // Leaving saves what was changed, so it has to come after.
    expect(onAmountChange.mock.invocationCallOrder[0]).toBeLessThan(
      onLeave.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("keeps focus on its line once confirmed", () => {
    const { rerender } = render(viewOf([paidEstimate]));
    const line = note()?.closest("[tabindex]");
    confirmButton().focus();
    fireEvent.click(confirmButton());
    rerender(viewOf([{ ...paidEstimate, estimated: false }]));
    expect(document.activeElement).toBe(line);
  });

  it("names the Bill when it is announced", () => {
    render(viewOf([paidEstimate]));
    expect(note()?.closest("[role=status]")?.textContent).toContain(
      COPY.costNeededStatus({ day: "Jan 20", name: "Electric" }),
    );
  });

  it("describes the amount's input", () => {
    render(viewOf([paidEstimate]));
    const ids = screen
      .getByLabelText(COPY.amountAriaLabel({ day: "Jan 20", name: "Electric" }))
      .getAttribute("aria-describedby")
      ?.split(" ");
    expect(ids).toContain(note()?.id);
  });
});
