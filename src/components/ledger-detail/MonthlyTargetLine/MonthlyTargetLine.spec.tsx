import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MonthlyTargetLine } from "@/components/ledger-detail/MonthlyTargetLine";

afterEach(cleanup);

const TARGET = {
  nextMonth: { amount: 2340, month: "2027-01" },
  thisMonth: { amount: 2310.5, month: "2026-12" },
};

describe("MonthlyTargetLine (#1354)", () => {
  it("names each month with the Bills' target", () => {
    const { container } = render(
      <MonthlyTargetLine kind="bills" target={TARGET} />,
    );
    expect(container.textContent).toBe(
      "Monthly target for Bills: December\u00a0$2,310.50 · January\u00a0$2,340.00",
    );
  });

  it("says when it is for Budgets", () => {
    const { container } = render(
      <MonthlyTargetLine kind="budgets" target={TARGET} />,
    );
    expect(container.textContent).toContain("for Budgets:");
  });
});
