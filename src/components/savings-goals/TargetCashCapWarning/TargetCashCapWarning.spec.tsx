import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TargetCashCapWarning } from "@/components/savings-goals/TargetCashCapWarning";
import { TARGET_CASH_CAP_WARNING_COPY } from "@/components/savings-goals/TargetCashCapWarning/TargetCashCapWarning.copy";

afterEach(cleanup);

function renderWarning(targetAmount: string, cashCap?: number) {
  render(
    <TargetCashCapWarning
      cashCap={cashCap}
      id="warning"
      targetAmount={targetAmount}
    />,
  );
  return screen.getByRole("status");
}

describe("TargetCashCapWarning", () => {
  it("warns of a target above the cash cap", () => {
    expect(renderWarning("1500", 1000).textContent).toBe(
      TARGET_CASH_CAP_WARNING_COPY.message("$1,000.00"),
    );
  });

  it("says nothing of a target at the cash cap", () => {
    expect(renderWarning("1000", 1000).textContent).toBe("");
  });

  it("says nothing of an empty target", () => {
    expect(renderWarning("", 0).textContent).toBe("");
  });

  it("says nothing when the ledger has no cash cap", () => {
    expect(renderWarning("1500").textContent).toBe("");
  });
});
