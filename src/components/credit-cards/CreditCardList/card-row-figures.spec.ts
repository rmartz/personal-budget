import { describe, expect, it } from "vitest";

import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { cardRowFigures } from "@/components/credit-cards/CreditCardList/card-row-figures";
import { CREDIT_CARD_LIST_COPY as COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";

const MONTH = "2026-12";

describe("cardRowFigures", () => {
  it("shows nothing while the balances load", () => {
    expect(cardRowFigures("c1", undefined, MONTH)).toEqual([]);
  });

  it("says the balance is unavailable when the balances failed", () => {
    expect(cardRowFigures("c1", "unavailable", MONTH)).toEqual([
      { text: ACCOUNTS_PAGE_COPY.balanceUnavailable },
    ]);
  });

  it("says there is no balance for a card with none", () => {
    expect(cardRowFigures("c1", {}, MONTH)).toEqual([
      { text: ACCOUNTS_PAGE_COPY.noBalance },
    ]);
  });

  it("shows the statement alone when the total matches it", () => {
    const figures = cardRowFigures(
      "c1",
      {
        c1: {
          statementBalance: { amount: 640, month: MONTH },
          totalBalance: { amount: 640, month: MONTH },
        },
      },
      MONTH,
    );
    expect(figures.map((f) => f.text)).toEqual([
      COPY.statementFigure({ amount: "$640.00" }),
    ]);
  });

  it("shows the total too when it differs", () => {
    const figures = cardRowFigures(
      "c1",
      {
        c1: {
          statementBalance: { amount: 640, month: MONTH },
          totalBalance: { amount: 915.5, month: MONTH },
        },
      },
      MONTH,
    );
    expect(figures.map((f) => f.text)).toEqual([
      COPY.statementFigure({ amount: "$640.00" }),
      COPY.totalFigure({ amount: "$915.50" }),
    ]);
  });

  it("shows a total of the same amount from a later month", () => {
    const figures = cardRowFigures(
      "c1",
      {
        c1: {
          statementBalance: { amount: 300, month: "2026-10" },
          totalBalance: { amount: 300, month: MONTH },
        },
      },
      MONTH,
    );
    expect(figures.map((f) => f.text)).toEqual([
      COPY.statementFigure({ amount: "$300.00" }),
      COPY.totalFigure({ amount: "$300.00" }),
    ]);
  });

  it("notes a statement from an earlier month", () => {
    const [statement] = cardRowFigures(
      "c1",
      { c1: { statementBalance: { amount: 640, month: "2026-09" } } },
      MONTH,
    );
    expect(statement?.note?.freshness).toBe("stale");
  });

  it("notes only the figure that is from an earlier month", () => {
    const figures = cardRowFigures(
      "c1",
      {
        c1: {
          statementBalance: { amount: 300, month: "2026-11" },
          totalBalance: { amount: 720, month: MONTH },
        },
      },
      MONTH,
    );
    expect(figures.map((f) => f.note?.freshness)).toEqual([
      "recent",
      undefined,
    ]);
  });
});
