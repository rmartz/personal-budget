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
import { paidBillKey } from "@/lib/reconciliation/input-fields";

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
  isPaid: false,
  isPaidByEntryDay: false,
};
const rent: PlacedBillPayment = {
  ...makeBillPayment({ amount: 1900, date: "2027-01-01", isFixed: true }),
  accountId: "checking",
  isPaid: false,
  isPaidByEntryDay: false,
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
    onPaidChange: vi.fn(),
    onRetry: vi.fn(),
  };
  render(
    <ReconcileBillsView bills={[billOf(electric)]} {...handlers} {...props} />,
  );
  return handlers;
}

const itemsIn = (name: string) =>
  within(screen.getByRole("list", { name })).getAllByRole("listitem");

const electricInput = () =>
  screen.getByLabelText<HTMLInputElement>(
    COPY.amountAriaLabel({ day: "Jan 20", name: "Electric" }),
  );

const paidBox = (name: string, day: string) =>
  screen.getByRole<HTMLInputElement>("checkbox", {
    name: COPY.paidAriaLabel({ day, name }),
  });

describe("ReconcileBillsView", () => {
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

  it("says which Bills Everyday holds", () => {
    renderView();
    expect(screen.getByText(COPY.holdsUntilPaid)).toBeDefined();
  });

  it("shows a varying Bill's amount in an input", () => {
    renderView();
    expect(electricInput().value).toBe("120.00");
  });

  it("marks an estimated amount", () => {
    renderView();
    expect(screen.getByText(COPY.estimatedMarker)).toBeDefined();
  });

  it("stops marking an estimate once it is edited, before it saves", () => {
    renderView({ editedAmounts: { [electric.id]: 131.5 } });
    expect(screen.queryByText(COPY.estimatedMarker)).toBeNull();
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

describe("ReconcileBillsView — Paid (#1352)", () => {
  it("starts each payment unchecked", () => {
    renderView();
    expect(paidBox("Electric", "Jan 20").checked).toBe(false);
  });

  it("gives each due date of a Bill its own checkbox", () => {
    renderView({
      bills: [
        billOf(
          { ...electric, isPaid: true },
          { ...electric, date: "2027-01-27", id: "second" },
        ),
      ],
    });
    expect(
      ["Jan 20", "Jan 27"].map((day) => paidBox("Electric", day).checked),
    ).toEqual([true, false]);
  });

  it("reports the payment checked", () => {
    const { onPaidChange } = renderView();
    fireEvent.click(paidBox("Electric", "Jan 20"));
    expect(onPaidChange).toHaveBeenCalledExactlyOnceWith(electric, true);
  });

  it("reports the payment unchecked", () => {
    const paid = { ...electric, isPaid: true };
    const { onPaidChange } = renderView({ bills: [billOf(paid)] });
    fireEvent.click(paidBox("Electric", "Jan 20"));
    expect(onPaidChange).toHaveBeenCalledExactlyOnceWith(paid, false);
  });

  it("keeps a paid estimate's amount editable", () => {
    const { onAmountChange } = renderView({
      bills: [billOf({ ...electric, isPaid: true })],
    });
    fireEvent.change(electricInput(), { target: { value: "131.5" } });
    expect(onAmountChange).toHaveBeenCalledOnce();
  });

  it("offers to save a failed mark again, on a fixed Bill too", () => {
    const onRetrySave = vi.fn();
    renderView({
      bills: [billOf(rent)],
      fieldSaves: { [paidBillKey(rent.id)]: { edit: 1, state: "failed" } },
      onRetrySave,
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: RECONCILE_FIELD_SAVE_VIEW_COPY.retry("Rent"),
      }),
    );
    expect(onRetrySave).toHaveBeenCalledOnce();
  });
});

describe("ReconcileBillsView — Bills just outside the month (#1360)", () => {
  const nextRent = { ...rent, date: "2027-02-01", id: "rent_2027-02-01" };

  it("lists them apart from the month's own", () => {
    renderView({ nearbyBills: [billOf(nextRent)] });
    expect(itemsIn(COPY.heading)).toHaveLength(1);
    expect(itemsIn(COPY.nearbyHeading)[0]?.textContent).toContain("Feb 1");
  });

  it("shows no second list without any", () => {
    renderView();
    expect(screen.queryByText(COPY.nearbyHeading)).toBeNull();
  });

  it("shows only that list when the month has no Bills of its own", () => {
    renderView({ bills: [], nearbyBills: [billOf(nextRent)] });
    expect(screen.queryByRole("list", { name: COPY.heading })).toBeNull();
    expect(itemsIn(COPY.nearbyHeading)).toHaveLength(1);
  });

  it.each([
    ["the month's own", [billOf(rent)]],
    ["the nearby ones, with none of its own", []],
  ])("explains the Paid boxes once, above %s", (_, bills) => {
    renderView({ bills, nearbyBills: [billOf(nextRent)] });
    expect(screen.getAllByText(COPY.holdsUntilPaid)).toHaveLength(1);
  });

  /** What the row says under Rent, $1,900, with `hold` held for it. */
  function rentNote(hold: { amount: number; invested?: number }) {
    renderView({
      nearbyBills: [billOf(nextRent)],
      nearbyHeld: { [nextRent.id]: { id: nextRent.id, ...hold } },
    });
    return screen.getByText(/^Everyday holds \$/).textContent;
  }

  it("says what isn't covered of one held in part", () => {
    expect(rentNote({ amount: 700 })).toBe(
      COPY.partlyHeld.notCovered({ held: "$700.00", notCovered: "$1,200.00" }),
    );
  });

  it("says when the rest is invested", () => {
    expect(rentNote({ amount: 700, invested: 1200 })).toBe(
      COPY.partlyHeld.invested({ held: "$700.00", invested: "$1,200.00" }),
    );
  });

  it("says both when only some of the rest is invested", () => {
    expect(rentNote({ amount: 700, invested: 500 })).toBe(
      COPY.partlyHeld.investedAndNotCovered({
        held: "$700.00",
        invested: "$500.00",
        notCovered: "$700.00",
      }),
    );
  });

  it("says it under the one payment of several held in part", () => {
    const later = { ...nextRent, date: "2027-02-05", id: "rent_2027-02-05" };
    renderView({
      nearbyBills: [{ ...billOf(nextRent), payments: [nextRent, later] }],
      nearbyHeld: {
        [later.id]: { amount: 700, id: later.id },
        [nextRent.id]: { amount: 1900, id: nextRent.id },
      },
    });
    const notes = screen.getAllByText(/^Everyday holds \$/);
    expect(notes.map((note) => note.closest("li")?.textContent)).toEqual([
      expect.stringContaining("Feb 5"),
    ]);
  });

  it("says what isn't covered of one paid but still held (#1384)", () => {
    const paid = { ...nextRent, isPaid: true, outdatedAccountId: "a" };
    renderView({
      nearbyBills: [billOf(paid)],
      nearbyHeld: { [paid.id]: { amount: 700, id: paid.id } },
    });
    expect(screen.getByText(/^Everyday holds \$/)).toBeDefined();
  });

  it("says nothing more for one held in full", () => {
    renderView({
      nearbyBills: [billOf(nextRent)],
      nearbyHeld: { [nextRent.id]: { amount: 1900, id: nextRent.id } },
    });
    expect(screen.queryByText(/^Everyday holds \$/)).toBeNull();
  });
});
