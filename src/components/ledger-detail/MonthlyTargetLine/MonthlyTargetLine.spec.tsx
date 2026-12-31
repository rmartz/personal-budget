import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MonthlyTargetLine } from "@/components/ledger-detail/MonthlyTargetLine";
import { MONTHLY_TARGET_LINE_COPY } from "@/components/ledger-detail/MonthlyTargetLine/MonthlyTargetLine.copy";

afterEach(cleanup);

describe("MonthlyTargetLine (#1354)", () => {
  it.each([
    { kind: "bills", nextMonth: 2340.5, thisMonth: 310 },
    { kind: "bills", nextMonth: 310, thisMonth: 2340.5 },
    { kind: "budgets", nextMonth: 2340.5, thisMonth: 2340.5 },
  ] as const)(
    "shows the larger month for $kind, of $thisMonth then $nextMonth",
    ({ kind, nextMonth, thisMonth }) => {
      const { container } = render(
        <MonthlyTargetLine
          kind={kind}
          target={{
            nextMonth: { amount: nextMonth, month: "2027-01" },
            thisMonth: { amount: thisMonth, month: "2026-12" },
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
