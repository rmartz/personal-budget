import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  RECONCILE_CLOSED_BILLS_COPY as COPY,
  ReconcileClosedBills,
} from "@/components/reconcile/ReconcileClosedBills";

afterEach(cleanup);

const phone = (dueOn: string) => ({
  amount: 60,
  billId: "phone",
  dueOn,
  estimated: false,
  id: `phone_${dueOn}`,
  name: "Phone",
});

describe("ReconcileClosedBills", () => {
  it("names a Bill once over its payments", () => {
    render(
      <ReconcileClosedBills
        heading="Bills and Subscriptions"
        rows={[phone("2027-01-05"), phone("2027-01-19")]}
      />,
    );
    expect(screen.getAllByText("Phone")).toHaveLength(1);
    expect(
      within(screen.getByRole("list", { name: "Phone" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(2);
  });

  it("shows which payments counted as paid, read-only (#1352)", () => {
    render(
      <ReconcileClosedBills
        heading="Bills and Subscriptions"
        rows={[{ ...phone("2027-01-05"), paid: true }, phone("2027-01-19")]}
      />,
    );
    const [early, late] = within(
      screen.getByRole("list", { name: "Phone" }),
    ).getAllByRole("listitem");
    expect(within(early!).getByText(COPY.paidMarker)).toBeDefined();
    expect(within(late!).queryByText(COPY.paidMarker)).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("says when a paid payment was still held (#1384)", () => {
    render(
      <ReconcileClosedBills
        heading="Bills and Subscriptions"
        rows={[{ ...phone("2027-01-05"), held: true, paid: true }]}
      />,
    );
    expect(screen.getByText(COPY.paidHeldHint)).toBeDefined();
  });
});
