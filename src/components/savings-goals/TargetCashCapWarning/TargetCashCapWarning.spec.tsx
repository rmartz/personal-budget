import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  type CashCapLedger,
  TargetCashCapWarning,
} from "@/components/savings-goals/TargetCashCapWarning";
import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";

afterEach(cleanup);

function renderWarning(targetAmount: string, ledger?: CashCapLedger) {
  render(
    <TargetCashCapWarning
      id="warning"
      ledger={ledger}
      targetAmount={targetAmount}
    />,
  );
  return screen.getByRole("status");
}

describe("TargetCashCapWarning", () => {
  it("warns of a target above the cash cap, naming the ledger", () => {
    expect(
      renderWarning("1500", { cashCap: 1000, name: "Vacation" }).textContent,
    ).toBe(
      TARGET_CASH_CAP_WARNING_COPY.message({
        cashCap: "$1,000.00",
        ledgerName: "Vacation",
      }),
    );
  });

  it("says nothing of a target at the cash cap", () => {
    expect(
      renderWarning("1000", { cashCap: 1000, name: "Vacation" }).textContent,
    ).toBe("");
  });

  it("says nothing of an empty target", () => {
    expect(
      renderWarning("", { cashCap: 0, name: "Vacation" }).textContent,
    ).toBe("");
  });

  it("says nothing when the ledger has no cash cap", () => {
    expect(
      renderWarning("1500", { cashCap: undefined, name: "Vacation" })
        .textContent,
    ).toBe("");
  });

  it("says nothing when there is no ledger", () => {
    expect(renderWarning("1500").textContent).toBe("");
  });
});
