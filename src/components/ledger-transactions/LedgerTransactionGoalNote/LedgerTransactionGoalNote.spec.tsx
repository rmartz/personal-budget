import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_TRANSACTION_LIST_COPY as COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionGoalNote } from "@/components/ledger-transactions/LedgerTransactionGoalNote";

afterEach(cleanup);

describe("LedgerTransactionGoalNote", () => {
  it("links a goal that is there", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{ goalId: "trip", goalName: "Trip", isGoalDeleted: false }}
      />,
    );
    expect(
      screen
        .getByRole("link", { name: COPY.goalLinkLabel("Trip") })
        .getAttribute("href"),
    ).toBe("/goals/trip/purchase");
  });

  it("marks a deleted goal's purchase", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{ goalId: "sofa", isGoalDeleted: true }}
      />,
    );
    expect(screen.getByText(COPY.deletedGoalLabel)).toBeDefined();
  });

  it("marks a purchase whose goal hasn't loaded", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{ goalId: "sofa", isGoalDeleted: false }}
      />,
    );
    expect(screen.getByText(COPY.goalPurchaseLabel)).toBeDefined();
  });

  it("marks a goal's funding moved between ledgers", () => {
    render(<LedgerTransactionGoalNote isGoalTransfer />);
    expect(screen.getByText(COPY.goalTransferLabel)).toBeDefined();
  });

  it("names a budget its spending came from, with no goal link", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{
          goalId: "food",
          goalName: "Eating Out",
          isGoalDeleted: false,
          isBudget: true,
        }}
      />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(COPY.budgetLinkLabel("Eating Out"))).toBeDefined();
  });

  it("marks a deleted budget's spending", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{ goalId: "food", isGoalDeleted: true, isBudget: true }}
      />,
    );
    expect(screen.getByText(COPY.deletedBudgetLabel)).toBeDefined();
  });

  it("links the goal a deposit is for", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{
          goalId: "trip",
          goalName: "Trip",
          isGoalDeleted: false,
          isEarmark: true,
        }}
      />,
    );
    expect(
      screen
        .getByRole("link", { name: COPY.earmarkLinkLabel("Trip") })
        .getAttribute("href"),
    ).toBe("/goals/trip/purchase");
  });

  it("marks a deposit for a goal no longer in this ledger", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{ goalId: "trip", isGoalDeleted: true, isEarmark: true }}
      />,
    );
    expect(screen.getByText(COPY.earmarkGoneLabel)).toBeDefined();
  });

  it("marks a deposit for a goal that hasn't loaded", () => {
    render(
      <LedgerTransactionGoalNote
        goalLink={{ goalId: "trip", isGoalDeleted: false, isEarmark: true }}
      />,
    );
    expect(screen.getByText(COPY.earmarkLabel)).toBeDefined();
  });

  it("marks a one-off deposit", () => {
    render(<LedgerTransactionGoalNote isOneOff />);
    expect(screen.getByText(COPY.oneOffLabel)).toBeDefined();
  });

  it("adds no one-off note to an ordinary deposit", () => {
    render(<LedgerTransactionGoalNote />);
    expect(screen.queryByText(COPY.oneOffLabel)).toBeNull();
  });

  it("names the Bill a payment is (#1291)", () => {
    render(
      <LedgerTransactionGoalNote
        isBillPayment
        goalLink={{ goalId: "phone", goalName: "Phone", isGoalDeleted: false }}
      />,
    );
    expect(
      screen.getByText(COPY.billLinkLabel({ name: "Phone" })),
    ).toBeDefined();
  });

  it("marks a deleted Bill's payment (#1291)", () => {
    render(
      <LedgerTransactionGoalNote
        isBillPayment
        goalLink={{ goalId: "phone", isGoalDeleted: true }}
      />,
    );
    expect(screen.getByText(COPY.deletedBillLabel)).toBeDefined();
  });

  it("marks a payment whose Bill hasn't loaded (#1291)", () => {
    render(
      <LedgerTransactionGoalNote
        isBillPayment
        goalLink={{ goalId: "phone", isGoalDeleted: false }}
      />,
    );
    expect(screen.getByText(COPY.billPaymentLabel)).toBeDefined();
  });
});
