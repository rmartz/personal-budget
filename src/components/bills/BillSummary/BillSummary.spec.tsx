import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BILL_LIST_ITEM_COPY } from "@/components/bills/BillListItem";
import {
  BILL_SUMMARY_COPY as COPY,
  BillSummary,
  type BillSummaryProps,
} from "@/components/bills/BillSummary";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { SavingsGoalBill } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const accounts = [
  {
    id: "thrift",
    name: "Thrift Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
];
const cards = [{ id: "rewards", name: "Rewards Card" }];

function renderSummary(props: Partial<BillSummaryProps> = {}) {
  render(
    <BillSummary
      accounts={accounts}
      cards={cards}
      entry={makeBillEntry()}
      {...props}
    />,
  );
}

const paidBy = (part: Partial<SavingsGoalBill>) =>
  makeBillEntry({ bill: { bill: { nextDueOn: "2027-03-03", ...part } } });

describe("BillSummary", () => {
  it("shows the next payment", () => {
    renderSummary();
    expect(
      screen.getByText(
        BILL_LIST_ITEM_COPY.dueLabel({ amount: "$600.00", day: "Mar 3" }),
      ),
    ).toBeDefined();
  });

  it("shows how often it repeats, at its own amount", () => {
    renderSummary({
      entry: makeBillEntry({
        facts: {
          nextPayment: { amount: 585, dueOn: "2027-03-03", estimated: false },
        },
      }),
    });
    expect(screen.getByText(/\$600\.00$/)).toBeDefined();
  });

  it("shows what is set aside", () => {
    renderSummary();
    expect(
      screen.getByText(COPY.setAside({ amount: "$400.00" })),
    ).toBeDefined();
  });

  it.each([
    [
      "the account it names",
      paidBy({ payingAccountId: "thrift" }),
      COPY.paidFrom({ account: "Thrift Checking" }),
    ],
    [
      "the card it is charged to",
      paidBy({ cardId: "rewards" }),
      COPY.chargedTo({ card: "Rewards Card" }),
    ],
    ["the Primary with nothing named", paidBy({}), COPY.paidFromPrimary],
    [
      "the Primary for an account that is gone",
      paidBy({ payingAccountId: "gone" }),
      COPY.paidFromPrimary,
    ],
    [
      "the Primary for a card that is gone",
      paidBy({ cardId: "gone" }),
      COPY.paidFromPrimary,
    ],
  ])("says it is paid from %s", (_name, entry, text) => {
    renderSummary({ entry });
    expect(screen.getByText(text)).toBeDefined();
  });

  it("doesn't call a card gone before the cards load", () => {
    renderSummary({ cards: undefined, entry: paidBy({ cardId: "rewards" }) });
    expect(screen.getByText(COPY.chargedToUnknownCard)).toBeDefined();
  });
});
