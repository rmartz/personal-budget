import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CreditCardDialog } from "@/components/credit-cards/CreditCardDialog";
import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";

afterEach(cleanup);

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

const ACCOUNTS: ReconciliationAccount[] = [
  { id: "checking", name: "Pursue Checking", tier: ShortTerm },
  { id: "thrift", name: "Thrift Checking", tier: ShortTerm },
  { id: "savings", name: "Alley Savings", tier: Reserve },
  { id: "mm", name: "Money Market", tier: LongTerm },
];

function renderDialog({
  accounts = ACCOUNTS,
  card,
  notLoaded = false,
}: {
  accounts?: ReconciliationAccount[];
  card?: CreditCard;
  notLoaded?: boolean;
} = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <CreditCardDialog
      accounts={notLoaded ? undefined : accounts}
      card={card}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      open
    />,
  );
  return { onSubmit };
}

const select = (label: string) =>
  screen.getByLabelText<HTMLSelectElement>(new RegExp(label));

const optionNames = (label: string) =>
  [...select(label).options].map((o) => o.text);

function save() {
  fireEvent.click(screen.getByText(COPY.submitButton));
}

describe("CreditCardDialog accounts", () => {
  it("offers only Everyday accounts to pay the statement", () => {
    renderDialog();
    expect(optionNames(COPY.payingLabel)).toEqual([
      COPY.anyEverydayAccount,
      "Pursue Checking",
      "Thrift Checking",
    ]);
  });

  it("offers only Savings accounts to hold the charges", () => {
    renderDialog();
    expect(optionNames(COPY.reserveLabel)).toEqual([
      COPY.anySavingsAccount,
      "Alley Savings",
    ]);
  });

  it("saves the chosen accounts with the card", () => {
    const { onSubmit } = renderDialog();
    fireEvent.change(screen.getByLabelText(COPY.nameLabel), {
      target: { value: "Rewards Card" },
    });
    fireEvent.change(select(COPY.payingLabel), {
      target: { value: "thrift" },
    });
    fireEvent.change(select(COPY.reserveLabel), {
      target: { value: "savings" },
    });
    save();
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Rewards Card",
      payingAccountId: "thrift",
      reserveAccountId: "savings",
    });
  });

  it("starts from the card's accounts", () => {
    renderDialog({
      card: { id: "rewards", name: "Rewards Card", payingAccountId: "thrift" },
    });
    expect(select(COPY.payingLabel).value).toBe("thrift");
  });

  it("saves an account moved out of Everyday as any Everyday account", () => {
    const { onSubmit } = renderDialog({
      card: { id: "rewards", name: "Rewards Card", payingAccountId: "mm" },
    });
    save();
    const [saved] = onSubmit.mock.calls[0] as [{ payingAccountId?: string }];
    expect(saved.payingAccountId).toBeUndefined();
  });

  it("hides a choice its type has no account for", () => {
    renderDialog({
      accounts: [{ id: "checking", name: "Pursue Checking", tier: ShortTerm }],
    });
    expect(screen.queryByLabelText(new RegExp(COPY.reserveLabel))).toBeNull();
  });

  it("says the accounts haven't loaded", () => {
    renderDialog({ notLoaded: true });
    expect(screen.getByText(COPY.accountsNotLoaded)).toBeDefined();
  });
});
