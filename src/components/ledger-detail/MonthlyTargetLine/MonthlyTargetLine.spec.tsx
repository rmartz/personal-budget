import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MonthlyTargetLine } from "@/components/ledger-detail/MonthlyTargetLine";
import { MONTHLY_TARGET_LINE_COPY } from "@/components/ledger-detail/MonthlyTargetLine/MonthlyTargetLine.copy";

afterEach(cleanup);

describe("MonthlyTargetLine (#1354)", () => {
  it.each(["bills", "budgets"] as const)(
    "shows one amount for the %s, with what it is on hover",
    (kind) => {
      const { container } = render(
        <MonthlyTargetLine
          kind={kind}
          target={{
            nextMonth: { amount: 2340.5, month: "2027-01" },
            thisMonth: { amount: 310, month: "2026-12" },
          }}
        />,
      );
      const { hint, label } = MONTHLY_TARGET_LINE_COPY[kind];
      const amount = MONTHLY_TARGET_LINE_COPY.amountAMonth({
        amount: "$2,340.50",
      });
      expect(container.textContent).toBe(`${label} ${amount} ${hint}`);
      expect(screen.getByRole("button").textContent).toBe(`${amount} ${hint}`);
    },
  );
});
