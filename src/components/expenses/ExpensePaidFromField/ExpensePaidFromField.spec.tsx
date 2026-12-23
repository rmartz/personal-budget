import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EXPENSE_PAID_FROM_FIELD_COPY as COPY,
  ExpensePaidFromField,
  type ExpensePaidFromFieldProps,
} from "@/components/expenses/ExpensePaidFromField";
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

function renderField(props: Partial<ExpensePaidFromFieldProps> = {}) {
  render(
    <ExpensePaidFromField
      accounts={accounts}
      cards={[{ id: "rewards", name: "Rewards Card" }]}
      onPaidFromChange={vi.fn()}
      paidFrom={{ kind: "everyday" }}
      {...props}
    />,
  );
}

const select = () => screen.getByLabelText(COPY.label);

describe("ExpensePaidFromField", () => {
  it("offers only Everyday accounts", () => {
    renderField();
    expect(screen.queryByRole("option", { name: "Alley Savings" })).toBeNull();
  });

  it("reports a chosen account", () => {
    const onPaidFromChange = vi.fn();
    renderField({ onPaidFromChange });
    fireEvent.change(select(), { target: { value: "account:checking" } });
    expect(onPaidFromChange).toHaveBeenCalledExactlyOnceWith({
      accountId: "checking",
      kind: "account",
    });
  });

  it("reports a chosen card", () => {
    const onPaidFromChange = vi.fn();
    renderField({ onPaidFromChange });
    fireEvent.change(select(), { target: { value: "card:rewards" } });
    expect(onPaidFromChange).toHaveBeenCalledExactlyOnceWith({
      cardId: "rewards",
      kind: "card",
    });
  });

  it("reports any Everyday account for the blank choice", () => {
    const onPaidFromChange = vi.fn();
    renderField({
      onPaidFromChange,
      paidFrom: { cardId: "rewards", kind: "card" },
    });
    fireEvent.change(select(), { target: { value: "" } });
    expect(onPaidFromChange).toHaveBeenCalledExactlyOnceWith({
      kind: "everyday",
    });
  });

  it("explains that a card's expense isn't counted separately", () => {
    renderField({ paidFrom: { cardId: "rewards", kind: "card" } });
    expect(screen.getByText(COPY.cardHint)).toBeDefined();
  });

  it("is hidden with no Everyday account and no card", () => {
    renderField({ accounts: [], cards: [] });
    expect(screen.queryByLabelText(COPY.label)).toBeNull();
  });

  it("says so when the accounts haven't loaded", () => {
    renderField({ accounts: undefined });
    expect(screen.getByRole("status").textContent).toBe(COPY.notLoaded);
  });
});
