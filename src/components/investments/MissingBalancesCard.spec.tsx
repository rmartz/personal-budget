import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  MISSING_BALANCES_CARD_COPY,
  RECOMMENDATION_CARD_COPY,
} from "@/components/investments/copy";
import { MissingBalancesCard } from "@/components/investments/MissingBalancesCard";

afterEach(cleanup);

describe("MissingBalancesCard", () => {
  it("links to Reconcile to enter the month's balances", () => {
    render(<MissingBalancesCard buysTotal={450} sellsTotal={120} />);
    const link = screen.getByText(MISSING_BALANCES_CARD_COPY.title);
    expect(link.closest("a")?.getAttribute("href")).toBe("/reconcile");
  });

  it("still shows the ledgers' buys and sells", () => {
    render(<MissingBalancesCard buysTotal={450} sellsTotal={120} />);
    expect(
      screen.getByText(
        RECOMMENDATION_CARD_COPY.buysAndSells("$450.00", "$120.00"),
      ),
    ).toBeDefined();
  });
});
