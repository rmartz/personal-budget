import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ExpenseSummary } from "@/components/expenses/ExpenseSummary";
import { EXPENSE_SUMMARY_COPY as COPY } from "@/components/expenses/ExpenseSummary/ExpenseSummary.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const accounts = [
  {
    id: "checking",
    name: "Pursue Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
  {
    id: "savings",
    name: "Alley Savings",
    tier: ReconciliationAccountTier.Reserve,
  },
];
const cards = [{ id: "rewards", name: "Rewards Card" }];

describe("ExpenseSummary", () => {
  it("shows the Everyday tier and typical amount of an expense with no card", () => {
    render(
      <ExpenseSummary
        accounts={accounts}
        cards={cards}
        expense={{ id: "e1", name: "Electric", typicalAmount: 1234.5 }}
      />,
    );
    expect(
      screen.getByText(COPY.detail(COPY.notChargedToCard, "$1,234.50")),
    ).toBeDefined();
  });

  it.each([
    ["names the card", "rewards", COPY.chargedTo("Rewards Card")],
    ["covers a missing card", "gone", COPY.chargedToUnknownCard],
  ])("%s an expense is charged to", (_name, cardId, label) => {
    render(
      <ExpenseSummary
        accounts={accounts}
        cards={cards}
        expense={{
          cardId,
          id: "e1",
          name: "Streaming",
          typicalAmount: 15,
        }}
      />,
    );
    expect(screen.getByText(COPY.detail(label, "$15.00"))).toBeDefined();
  });

  it.each([
    [
      "names the account",
      "checking",
      COPY.paidFrom({ account: "Pursue Checking" }),
    ],
    ["shows Everyday for a missing account", "gone", COPY.notChargedToCard],
    [
      "shows Everyday for an account no longer Everyday",
      "savings",
      COPY.notChargedToCard,
    ],
  ])("%s an expense is paid from", (_name, payingAccountId, label) => {
    render(
      <ExpenseSummary
        accounts={accounts}
        cards={cards}
        expense={{
          id: "e1",
          name: "Rent",
          payingAccountId,
          typicalAmount: 900,
        }}
      />,
    );
    expect(screen.getByText(COPY.detail(label, "$900.00"))).toBeDefined();
  });
});
