import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  RECONCILE_BILLS_VIEW_COPY as COPY,
  ReconcileBillsView,
  type ReconcileBillsViewProps,
} from "@/components/reconcile/ReconcileBillsView";
import { RECONCILE_FIELD_SAVE_VIEW_COPY } from "@/components/reconcile/ReconcileFieldSaveView.copy";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

const electric: PlacedBillPayment = {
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
const rent: PlacedBillPayment = {
  ...makeBillPayment({ amount: 1900, date: "2027-01-01", isFixed: true }),
  accountId: "checking",
};

/** One Bill with these payments. */
function billOf(...payments: [PlacedBillPayment, ...PlacedBillPayment[]]) {
  const [{ billId, isBillDeleted, ledgerName, name }] = payments;
  return { billId, isBillDeleted, ledgerName, name, payments };
}

function renderView(props: Partial<ReconcileBillsViewProps> = {}) {
  const handlers = {
    onAmountChange: vi.fn(),
    onLeave: vi.fn(),
    onRetry: vi.fn(),
  };
  render(
    <ReconcileBillsView
      bills={[billOf(electric)]}
      earlier={[]}
      month="2027-01"
      upcoming={[]}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

const itemsIn = (name: string) =>
  within(screen.getByRole("list", { name })).getAllByRole("listitem");

const electricInput = () =>
  screen.getByLabelText<HTMLInputElement>(
    COPY.amountAriaLabel({ day: "Jan 20", name: "Electric" }),
  );

describe("ReconcileBillsView", () => {
  it("says when the month has no Bills due", () => {
    renderView({ bills: [], upcoming: [billOf(rent)] });
    expect(
      screen.getByText(COPY.noneDueIn({ month: "January" })),
    ).toBeDefined();
  });

  it("gives a Bill due once one line, with its day and Ledger", () => {
    renderView();
    expect(itemsIn(COPY.heading)).toHaveLength(1);
    expect(screen.getByText("Jan 20 · Home")).toBeDefined();
  });

  it("names the account of a Bill the Primary doesn't pay", () => {
    renderView({
      bills: [{ ...billOf(electric), accountName: "Thrift Checking" }],
    });
    expect(screen.getByText("Jan 20 · Home · Thrift Checking")).toBeDefined();
  });

  it("puts each due date of a Bill due twice under its one heading", () => {
    renderView({
      bills: [
        billOf(electric, { ...electric, date: "2027-01-27", id: "second" }),
      ],
    });
    expect(screen.getAllByRole("link", { name: "Electric" })).toHaveLength(1);
    expect(
      itemsIn("Electric").map(
        (item) => within(item).getByText(/^Jan \d+$/).textContent,
      ),
    ).toEqual(["Jan 20", "Jan 27"]);
  });

  it.each([
    ["inBalance", COPY.inBalance, COPY.inBalanceHint],
    ["notCovered", COPY.notCovered, COPY.notCoveredHint],
  ] as const)("marks a payment not counted: %s", (uncounted, label, hint) => {
    renderView({ bills: [billOf({ ...electric, uncounted })] });
    expect(
      screen.getByRole("button", { name: `${label} ${hint}` }),
    ).toBeDefined();
  });

  it("lists other months' Bills apart, to read only", () => {
    renderView({
      bills: [],
      earlier: [billOf({ ...electric, date: "2026-12-30" })],
      upcoming: [
        billOf(
          { ...electric, date: "2027-02-03" },
          { ...electric, date: "2027-02-10", id: "second" },
        ),
      ],
    });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(itemsIn(COPY.earlierHeading)[0]?.textContent).toContain("Dec 30");
    const [upcoming] = itemsIn(COPY.upcomingHeading);
    expect(upcoming?.textContent).toContain("Feb 3, Feb 10 · Home");
    expect(upcoming?.textContent).toContain("$240.00");
    expect(
      screen.getByText(
        COPY.otherMonthNote({ dueIn: "February", month: "January" }),
      ),
    ).toBeDefined();
    expect(
      screen.getByText(
        COPY.otherMonthNote({ dueIn: "December", month: "January" }),
      ),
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
    renderView({ bills: [billOf({ ...electric, estimated: false })] });
    expect(screen.queryByText(COPY.estimatedMarker)).toBeNull();
  });

  it("shows a fixed Bill's amount as text", () => {
    renderView({ bills: [billOf(rent)] });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("$1,900.00")).toBeDefined();
  });

  it("links each Bill's name to its page", () => {
    renderView();
    expect(
      screen.getByRole("link", { name: "Electric" }).getAttribute("href"),
    ).toBe("/bills/electric");
  });

  it("links to no page for a Bill that was deleted", () => {
    renderView({ bills: [billOf({ ...rent, isBillDeleted: true })] });
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("reports a changed amount by its payment", () => {
    const { onAmountChange } = renderView();
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    expect(onAmountChange).toHaveBeenCalledWith(electric, 131.5);
  });

  it("reports focus leaving a payment's input", () => {
    const { onLeave } = renderView();
    fireEvent.blur(electricInput());
    expect(onLeave).toHaveBeenCalledExactlyOnceWith(electric.id);
  });

  it("shows an edited amount over the stored one", () => {
    renderView({ editedAmounts: { [electric.id]: 131.5 } });
    expect(electricInput().value).toBe("131.50");
  });

  it("keeps a cleared input blank", () => {
    renderView({ editedAmounts: { [electric.id]: undefined } });
    expect(electricInput().value).toBe("");
  });

  it("offers to save a failed edit again", () => {
    const { onRetry } = renderView({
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
