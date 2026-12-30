import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileClosedBills } from "@/components/reconcile/ReconcileClosedBills";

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
        heading="Bills"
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

  it("shows a note only when given one", () => {
    render(
      <ReconcileClosedBills
        heading="Bills"
        note="Kept cash for them."
        rows={[phone("2027-01-05")]}
      />,
    );
    expect(screen.getByText("Kept cash for them.")).toBeDefined();
  });
});
