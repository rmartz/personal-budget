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
        holds={[]}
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

  it("says what each account held, and for which month", () => {
    render(
      <ReconcileClosedBills
        heading="Bills"
        holds={[
          {
            accountId: "pursue",
            accountName: "Pursue Checking",
            amount: 90,
            month: "2027-02",
          },
        ]}
        rows={[phone("2027-01-05")]}
      />,
    );
    expect(
      screen.getByText("Pursue Checking held $90.00 for February's Bills"),
    ).toBeDefined();
  });
});
