import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { BILL_DUE_LINE_COPY } from "@/components/bills/BillDueLine/BillDueLine.copy";
import {
  BILLS_VIEW_COPY as COPY,
  BillsView,
  type BillsViewProps,
} from "@/components/bills/BillsView";
import {
  BILL_COST_COPY,
  BILL_PAID_FROM_COPY,
  BILLS_NAME_COPY,
} from "@/components/bills/copy";
import { HIDDEN_ON_TOUCH_SCREENS } from "@/components/swipe-reveal/SwipeReveal";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

stubSwipeActionsWidth(160);
afterEach(cleanup);

const dueOn = (day: string) => ({
  nextPayment: { amount: 600, dueOn: day, estimated: false },
});
const insurance = makeBillEntry({ facts: dueOn("2027-03-03") });
const rent = makeBillEntry({
  bill: { id: "rent", name: "Rent" },
  facts: dueOn("2027-03-03"),
});
const vet = makeBillEntry({
  bill: { id: "vet", ledgerId: "pets", name: "Vet Plan" },
  facts: dueOn("2027-02-10"),
  ledgerName: "Pets",
});

function renderView(props: Partial<BillsViewProps> = {}) {
  const handlers = { onAdd: vi.fn(), onDelete: vi.fn(), onEdit: vi.fn() };
  render(
    <BillsView
      accounts={[]}
      bills={[insurance, rent, vet]}
      cards={[]}
      today="2027-01-10"
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

const rowOf = (name: string) =>
  screen.getByRole("link", { name }).closest("li")?.textContent ?? "";

describe("BillsView", () => {
  it("lists every Ledger's Bills together, the costliest a month first, then by name", () => {
    // Due last, and the costliest: its due date doesn't count.
    const gym = makeBillEntry({
      bill: {
        cadence: { anchorOn: "2027-06-01", every: 1, unit: "month" },
        id: "gym",
        name: "Gym",
        periodAmount: 200,
      },
      facts: dueOn("2027-06-01"),
    });
    renderView({ bills: [vet, rent, insurance, gym] });
    expect(
      within(screen.getByRole("list", { name: COPY.title }))
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/bills/gym", "/bills/insurance", "/bills/rent", "/bills/vet"]);
  });

  it.each([
    [
      "Ledger and period",
      COPY.ledgerAndRepeat({
        name: "Pets",
        repeat: BILL_DIALOG_COPY.repeatOptions.halfYear,
      }),
    ],
    ["next due date", COPY.due({ day: "Feb 10" })],
    ["amount", "$600.00"],
    ["paid from", BILL_PAID_FROM_COPY.primary],
    ["monthly cost", BILL_COST_COPY.averages({ amount: "$100" })],
  ])("gives a Bill's %s", (_name, text) => {
    renderView();
    expect(rowOf("Vet Plan")).toContain(text);
  });

  // On the button itself, so it shows there while it holds keyboard focus.
  it.each([
    ["Edit", COPY.editAriaLabel({ name: "Rent" })],
    ["Delete", COPY.deleteAriaLabel({ name: "Rent" })],
  ])("hides a Bill's %s button on touch screens", (_action, name) => {
    renderView();
    expect(screen.getByRole("button", { name }).className).toContain(
      HIDDEN_ON_TOUCH_SCREENS,
    );
  });

  it("gives a monthly Bill's usual cost beside an edited next payment", () => {
    const edited = makeBillEntry({
      bill: {
        cadence: { anchorOn: "2027-02-01", every: 1, unit: "month" },
        name: "Electric",
        periodAmount: 100,
      },
      facts: {
        nextPayment: { amount: 180, dueOn: "2027-02-01", estimated: false },
      },
    });
    renderView({ bills: [edited] });
    expect(rowOf("Electric")).toContain(
      BILL_COST_COPY.averages({ amount: "$100" }),
    );
  });

  it("rounds a monthly cost under a dollar up to $1, never to $0", () => {
    const small = makeBillEntry({
      bill: { name: "Domain", periodAmount: 1.5 },
    });
    renderView({ bills: [small] });
    expect(rowOf("Domain")).toContain(
      BILL_COST_COPY.averages({ amount: "$1" }),
    );
  });

  it("gives the year of a payment that could be taken for this year's", () => {
    const warehouse = makeBillEntry({
      bill: { id: "club", name: "Warehouse Club" },
      facts: dueOn("2028-01-03"),
    });
    renderView({ bills: [warehouse] });
    expect(rowOf("Warehouse Club")).toContain("Jan 3, 2028");
  });

  it.each(["accounts", "cards"])(
    "leaves out what pays a Bill until the %s load",
    (missing) => {
      renderView({ [missing]: undefined });
      expect(rowOf("Rent")).not.toContain(BILL_PAID_FROM_COPY.primary);
    },
  );

  it("marks an amount that is an estimate, and no other", () => {
    const water = makeBillEntry({
      bill: { id: "water", name: "Water" },
      facts: {
        nextPayment: { amount: 90, dueOn: "2027-02-10", estimated: true },
      },
    });
    renderView({ bills: [rent, water] });
    expect(rowOf("Water")).toContain(COPY.estimatedMarker);
    expect(rowOf("Rent")).not.toContain(COPY.estimatedMarker);
  });

  it("warns of a payment that would overdraw its Ledger, and no other", () => {
    const short = makeBillEntry({
      bill: { id: "water", name: "Water" },
      facts: { overdraws: true },
    });
    renderView({ bills: [rent, short] });
    expect(rowOf("Water")).toContain(BILL_DUE_LINE_COPY.overdrawsWarning);
    expect(rowOf("Rent")).not.toContain(BILL_DUE_LINE_COPY.overdrawsWarning);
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

  it("is headed by the feature's full name", () => {
    renderView();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      BILLS_NAME_COPY.full,
    );
  });

  it("starts its browser title with the feature's full name", () => {
    expect(COPY.pageTitle.startsWith(`${BILLS_NAME_COPY.full} |`)).toBe(true);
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
