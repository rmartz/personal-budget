import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileBillHolds } from "@/components/reconcile/ReconcileBillHolds";

afterEach(cleanup);

const holds = [
  {
    accountId: "thrift",
    accountName: "Thrift Checking",
    amount: 4200,
    month: "2026-12",
  },
  {
    accountId: "pursue",
    accountName: "Pursue Checking",
    amount: 310,
    month: "2027-01",
  },
];

describe("ReconcileBillHolds", () => {
  it("says what each account holds, and for which month", () => {
    render(<ReconcileBillHolds holds={holds} />);
    expect(
      screen.getByText("Thrift Checking holds $4,200.00 for December's Bills"),
    ).toBeDefined();
    expect(
      screen.getByText("Pursue Checking holds $310.00 for January's Bills"),
    ).toBeDefined();
  });

  it("says what a closed month's accounts held", () => {
    render(<ReconcileBillHolds holds={holds} isClosed />);
    expect(
      screen.getByText("Thrift Checking held $4,200.00 for December's Bills"),
    ).toBeDefined();
  });
});
