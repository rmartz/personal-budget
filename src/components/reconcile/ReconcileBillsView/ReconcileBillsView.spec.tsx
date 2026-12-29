import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  RECONCILE_BILLS_VIEW_COPY as COPY,
  ReconcileBillsView,
  type ReconcileBillsViewProps,
} from "@/components/reconcile/ReconcileBillsView";
import { RECONCILE_FIELD_SAVE_VIEW_COPY } from "@/components/reconcile/ReconcileFieldSaveView.copy";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

const days = { from: "Jan 15", to: "Feb 14" };
const electric = {
  ...makeBillPayment({
    amount: 120,
    billId: "electric",
    date: "2027-01-20",
    estimated: true,
    id: "electric_2027-01-20",
    name: "Electric",
  }),
  accountId: "checking",
};
const rent = {
  ...makeBillPayment({ amount: 1900, date: "2027-02-01", isFixed: true }),
  accountId: "checking",
};

function renderView(
  payments = [electric],
  props: Partial<ReconcileBillsViewProps> = {},
) {
  const onAmountChange = vi.fn();
  const onFocusChange = vi.fn();
  const onLeave = vi.fn();
  const onRetry = vi.fn();
  render(
    <ReconcileBillsView
      accountBills={[
        {
          accountId: "checking",
          accountName: "Pursue Checking",
          payments,
          window: { from: "2027-01-15", to: "2027-02-14" },
        },
      ]}
      onAmountChange={onAmountChange}
      onFocusChange={onFocusChange}
      onLeave={onLeave}
      onRetry={onRetry}
      {...props}
    />,
  );
  return { onAmountChange, onFocusChange, onLeave, onRetry };
}

const electricInput = () =>
  screen.getByLabelText<HTMLInputElement>(
    COPY.amountAriaLabel({ day: "Jan 20", name: "Electric" }),
  );

describe("ReconcileBillsView", () => {
  it("gives the days an account covers", () => {
    renderView();
    expect(screen.getByText(COPY.dueIn(days))).toBeDefined();
  });

  it("says when an account has no Bills due in its days", () => {
    renderView([]);
    expect(screen.getByText(COPY.noneDueIn(days))).toBeDefined();
  });

  it("names each payment's day and Ledger", () => {
    renderView();
    expect(
      screen.getByText(COPY.paymentDetail({ day: "Jan 20", ledger: "Home" })),
    ).toBeDefined();
  });

  it("shows a varying Bill's amount in an input", () => {
    renderView();
    expect(electricInput().value).toBe("120.00");
  });

  it("marks an estimated amount", () => {
    renderView();
    expect(screen.getByText(COPY.estimatedMarker)).toBeDefined();
  });

  it("doesn't mark an amount the user entered", () => {
    renderView([{ ...electric, estimated: false }]);
    expect(screen.queryByText(COPY.estimatedMarker)).toBeNull();
  });

  it("shows a fixed Bill's amount as text, with a link to the Bill", () => {
    renderView([rent]);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("$1,900.00")).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: COPY.viewAriaLabel({ name: "Rent" }) })
        .getAttribute("href"),
    ).toBe("/bills/rent");
  });

  it("links to no page for a fixed Bill that was deleted", () => {
    renderView([{ ...rent, isBillDeleted: true }]);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("reports a changed amount by its payment", () => {
    const { onAmountChange } = renderView();
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    expect(onAmountChange).toHaveBeenCalledWith(electric, 131.5);
  });

  it("reports focus entering and leaving the section, not moving in it", () => {
    const { onFocusChange } = renderView();
    const estimate = screen.getByRole("button", {
      name: new RegExp(COPY.estimatedMarker),
    });
    act(() => {
      electricInput().focus();
      estimate.focus();
    });
    expect(onFocusChange).toHaveBeenCalledWith(true);
    // As when another window takes focus: the active element stays.
    fireEvent.blur(estimate);
    expect(onFocusChange).not.toHaveBeenCalledWith(false);
    act(() => {
      estimate.blur();
    });
    expect(onFocusChange).toHaveBeenLastCalledWith(false);
  });

  it("reports focus leaving a payment's input", () => {
    const { onLeave } = renderView();
    fireEvent.blur(electricInput());
    expect(onLeave).toHaveBeenCalledExactlyOnceWith(electric.id);
  });

  it("shows an edited amount over the stored one", () => {
    renderView([electric], { editedAmounts: { [electric.id]: 131.5 } });
    expect(electricInput().value).toBe("131.50");
  });

  it("keeps a cleared input blank", () => {
    renderView([electric], { editedAmounts: { [electric.id]: undefined } });
    expect(electricInput().value).toBe("");
  });

  it("offers to save a failed edit again", () => {
    const { onRetry } = renderView([electric], {
      saves: { [electric.id]: { edit: 1, state: "failed" } },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: RECONCILE_FIELD_SAVE_VIEW_COPY.retry("Electric"),
      }),
    );
    expect(onRetry).toHaveBeenCalledExactlyOnceWith(electric.id);
  });
});
