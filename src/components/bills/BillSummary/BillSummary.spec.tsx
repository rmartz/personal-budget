import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BILL_DUE_LINE_COPY } from "@/components/bills/BillDueLine";
import {
  BILL_SUMMARY_COPY as COPY,
  BillSummary,
  type BillSummaryProps,
} from "@/components/bills/BillSummary";
import { BILL_COST_COPY, BILL_PAID_FROM_COPY } from "@/components/bills/copy";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { SavingsGoalBill } from "@/lib/firebase/schema/savings-goals";

// Whether a due day shows its year is told from today.
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-10T12:00:00"), toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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
        BILL_DUE_LINE_COPY.dueLabel({ amount: "$600.00", day: "Mar 3" }),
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

  it("shows what it costs a month on average", () => {
    renderSummary();
    expect(
      screen.getByText(BILL_COST_COPY.averages({ amount: "$100" })),
    ).toBeDefined();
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
      BILL_PAID_FROM_COPY.account({ account: "Thrift Checking" }),
    ],
    [
      "the card it is charged to",
      paidBy({ cardId: "rewards" }),
      BILL_PAID_FROM_COPY.card({ card: "Rewards Card" }),
    ],
    ["the Primary with nothing named", paidBy({}), BILL_PAID_FROM_COPY.primary],
    [
      "the Primary for an account that is gone",
      paidBy({ payingAccountId: "gone" }),
      BILL_PAID_FROM_COPY.primary,
    ],
    [
      "the Primary for a card that is gone",
      paidBy({ cardId: "gone" }),
      BILL_PAID_FROM_COPY.primary,
    ],
  ])("says it is paid from %s", (_name, entry, text) => {
    renderSummary({ entry });
    expect(screen.getByText(text)).toBeDefined();
  });

  it("doesn't call a card gone before the cards load", () => {
    renderSummary({ cards: undefined, entry: paidBy({ cardId: "rewards" }) });
    expect(screen.getByText(BILL_PAID_FROM_COPY.unknownCard)).toBeDefined();
  });
});
