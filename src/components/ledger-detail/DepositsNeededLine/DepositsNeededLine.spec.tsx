import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DepositsNeededLine } from "@/components/ledger-detail/DepositsNeededLine";

afterEach(cleanup);

const NEED = {
  nextMonth: { amount: 0, month: "2027-01" },
  thisMonth: { amount: 2310.5, month: "2026-12" },
};

describe("DepositsNeededLine (#1354)", () => {
  it("names what Bills need and each month", () => {
    const { container } = render(
      <DepositsNeededLine kind="bills" need={NEED} />,
    );
    expect(container.textContent).toBe(
      "Deposits needed for Bills: December\u00a0$2,310.50 · January\u00a0$0.00",
    );
  });

  it("says when it is for Budgets", () => {
    const { container } = render(
      <DepositsNeededLine kind="budgets" need={NEED} />,
    );
    expect(container.textContent).toContain("for Budgets:");
  });
});
