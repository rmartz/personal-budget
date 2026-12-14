import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RECOMMENDATION_CARD_COPY } from "./copy";
import {
  RecommendationCard,
  type RecommendationCardProps,
} from "./RecommendationCard";

afterEach(cleanup);

function makeProps(
  overrides: Partial<RecommendationCardProps> = {},
): RecommendationCardProps {
  return {
    buysTotal: 450,
    recommendedAmount: 330,
    sellsTotal: 120,
    ...overrides,
  };
}

describe("RecommendationCard — headline", () => {
  it("shows a buy for a positive recommendation", () => {
    render(<RecommendationCard {...makeProps({ recommendedAmount: 330 })} />);
    expect(
      screen.getByText(RECOMMENDATION_CARD_COPY.buy("$330.00")),
    ).toBeDefined();
  });

  it("shows a sell for a negative recommendation", () => {
    render(<RecommendationCard {...makeProps({ recommendedAmount: -75 })} />);
    expect(
      screen.getByText(RECOMMENDATION_CARD_COPY.sell("$75.00")),
    ).toBeDefined();
  });

  it("shows a hold for a zero recommendation", () => {
    render(<RecommendationCard {...makeProps({ recommendedAmount: 0 })} />);
    expect(screen.getByText(RECOMMENDATION_CARD_COPY.hold)).toBeDefined();
  });
});

describe("RecommendationCard — ledger totals", () => {
  it("shows the ledgers' buys and sells", () => {
    render(<RecommendationCard {...makeProps()} />);
    expect(
      screen.getByText(
        RECOMMENDATION_CARD_COPY.buysAndSells("$450.00", "$120.00"),
      ),
    ).toBeDefined();
  });
});

describe("RecommendationCard — month not saved", () => {
  it("says the amount isn't known yet", () => {
    render(
      <RecommendationCard {...makeProps({ recommendedAmount: undefined })} />,
    );
    expect(screen.getByText(RECOMMENDATION_CARD_COPY.unknown)).toBeDefined();
  });

  it("links to Reconcile", () => {
    render(
      <RecommendationCard {...makeProps({ recommendedAmount: undefined })} />,
    );
    const link = screen.getByText(RECOMMENDATION_CARD_COPY.notSaved);
    expect(link.closest("a")?.getAttribute("href")).toBe("/reconcile");
  });
});

describe("RecommendationCard — changed since the save", () => {
  it("links to Reconcile to save again", () => {
    render(<RecommendationCard {...makeProps({ changedSinceSave: true })} />);
    const link = screen.getByText(RECOMMENDATION_CARD_COPY.changedSinceSave);
    expect(link.closest("a")?.getAttribute("href")).toBe("/reconcile");
  });

  it("says nothing when the saved month is up to date", () => {
    render(<RecommendationCard {...makeProps({ changedSinceSave: false })} />);
    expect(
      screen.queryByText(RECOMMENDATION_CARD_COPY.changedSinceSave),
    ).toBeNull();
  });
});
