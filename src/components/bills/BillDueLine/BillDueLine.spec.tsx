import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  BILL_DUE_LINE_COPY,
  BillDueLine,
} from "@/components/bills/BillDueLine";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";

afterEach(cleanup);

describe("BillDueLine", () => {
  it("shows the payment's amount and day", () => {
    render(<BillDueLine facts={makeBillEntry().facts} today="2027-01-10" />);
    expect(
      screen.getByText(
        BILL_DUE_LINE_COPY.dueLabel({ amount: "$600.00", day: "Mar 3" }),
      ),
    ).toBeDefined();
  });

  it("says an estimate is about its amount", () => {
    const { facts } = makeBillEntry({
      facts: {
        nextPayment: { amount: 60, dueOn: "2027-03-03", estimated: true },
      },
    });
    render(<BillDueLine facts={facts} today="2027-01-10" />);
    expect(
      screen.getByText(
        BILL_DUE_LINE_COPY.estimatedDueLabel({
          amount: "$60.00",
          day: "Mar 3",
        }),
      ),
    ).toBeDefined();
  });

  it("gives the year of a day far into next year", () => {
    render(<BillDueLine facts={makeBillEntry().facts} today="2026-06-10" />);
    expect(
      screen.getByText(
        BILL_DUE_LINE_COPY.dueLabel({ amount: "$600.00", day: "Mar 3, 2027" }),
      ),
    ).toBeDefined();
  });

  it("offers the warning only when the payment overdraws its Ledger", () => {
    const { rerender } = render(
      <BillDueLine facts={makeBillEntry().facts} today="2027-01-10" />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    rerender(
      <BillDueLine
        facts={makeBillEntry({ facts: { overdraws: true } }).facts}
      />,
    );
    expect(screen.getByRole("button")).toBeDefined();
  });
});
