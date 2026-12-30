import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MonthlyTargetLine } from "@/components/ledger-detail/MonthlyTargetLine";
import { MONTHLY_TARGET_LINE_COPY } from "@/components/ledger-detail/MonthlyTargetLine/MonthlyTargetLine.copy";

afterEach(cleanup);

describe("MonthlyTargetLine (#1354)", () => {
  it.each(["bills", "budgets"] as const)(
    "names each month with the target of the %s",
    (kind) => {
      const { container } = render(
        <MonthlyTargetLine
          kind={kind}
          target={{
            nextMonth: { amount: 2340, month: "2027-01" },
            thisMonth: { amount: 2310.5, month: "2026-12" },
          }}
        />,
      );
      expect(container.textContent).toBe(
        MONTHLY_TARGET_LINE_COPY[kind]({
          amount: "$2,310.50",
          month: "December",
          nextAmount: "$2,340.00",
          nextMonth: "January",
        }),
      );
    },
  );
});
