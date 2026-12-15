import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GOAL_PURCHASE_WARNING_COPY as COPY } from "./copy";
import { GoalPurchaseWarning } from "./GoalPurchaseWarning";

afterEach(cleanup);

describe("GoalPurchaseWarning", () => {
  it("says there is not enough cash for the purchase", () => {
    render(<GoalPurchaseWarning ledgerCashBalance={1100} />);
    expect(screen.getByText(COPY.title)).toBeDefined();
  });

  it("says how much cash the ledger has", () => {
    render(<GoalPurchaseWarning ledgerCashBalance={1100} />);
    expect(screen.getByText(COPY.description("$1,100.00"))).toBeDefined();
  });
});
