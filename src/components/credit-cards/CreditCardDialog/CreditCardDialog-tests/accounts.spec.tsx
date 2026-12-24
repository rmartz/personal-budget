import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection";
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

const advanced = () =>
  screen.queryByRole("button", { name: ADVANCED_SECTION_COPY.title });

function openAdvanced() {
  const trigger = advanced();
  if (trigger === null) throw new Error("No Advanced section");
  fireEvent.click(trigger);
}

function save() {
  fireEvent.click(screen.getByText(COPY.submitButton));
}

describe("CreditCardDialog accounts", () => {
  it("offers only Everyday accounts to pay the statement, outside Advanced", () => {
    renderDialog();
    expect(optionNames(COPY.payingLabel)).toEqual([
      COPY.primaryAccountOption,
      "Pursue Checking",
      "Thrift Checking",
    ]);
  });

  it("lists the Everyday accounts oldest first, not by name", () => {
    // Push-key ids sort by when the account was added.
    renderDialog({
      accounts: [
        { id: "-OB", name: "Alley Checking", tier: ShortTerm },
        { id: "-OA", name: "Zephyr Checking", tier: ShortTerm },
      ],
    });
    expect(optionNames(COPY.payingLabel)).toEqual([
      COPY.primaryAccountOption,
      "Zephyr Checking",
      "Alley Checking",
    ]);
  });

  it("offers only Savings accounts to hold the charges", () => {
    renderDialog();
    openAdvanced();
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
    openAdvanced();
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

  it("saves an account moved out of Everyday as the Primary account", () => {
    const { onSubmit } = renderDialog({
      card: { id: "rewards", name: "Rewards Card", payingAccountId: "mm" },
    });
    save();
    const [saved] = onSubmit.mock.calls[0] as [{ payingAccountId?: string }];
    expect(saved.payingAccountId).toBeUndefined();
  });

  it("hides a choice its type has no account for", () => {
    renderDialog({
      accounts: [{ id: "mm", name: "Money Market", tier: LongTerm }],
    });
    expect(screen.queryByLabelText(new RegExp(COPY.payingLabel))).toBeNull();
  });

  it("keeps the pending charges account collapsed for a card with none chosen", () => {
    renderDialog();
    expect(screen.queryByLabelText(new RegExp(COPY.reserveLabel))).toBeNull();
  });

  it("shows the accounts open for a card with one chosen", () => {
    renderDialog({
      card: {
        id: "rewards",
        name: "Rewards Card",
        reserveAccountId: "savings",
      },
    });
    expect(select(COPY.reserveLabel).value).toBe("savings");
  });

  it("offers the due day in Advanced with no Savings account", () => {
    renderDialog({
      accounts: [{ id: "checking", name: "Pursue Checking", tier: ShortTerm }],
    });
    openAdvanced();
    expect(select(COPY.dueDayLabel)).toBeDefined();
  });

  it("keeps the due day collapsed for a card with none set", () => {
    renderDialog();
    expect(screen.queryByLabelText(new RegExp(COPY.dueDayLabel))).toBeNull();
  });

  it("saves the chosen due day with the card", () => {
    const { onSubmit } = renderDialog();
    fireEvent.change(screen.getByLabelText(COPY.nameLabel), {
      target: { value: "Rewards Card" },
    });
    openAdvanced();
    fireEvent.change(select(COPY.dueDayLabel), { target: { value: "15" } });
    save();
    const [saved] = onSubmit.mock.calls[0] as [{ dueDay?: number }];
    expect(saved.dueDay).toBe(15);
  });

  it("starts from the card's due day", () => {
    renderDialog({ card: { dueDay: 28, id: "rewards", name: "Rewards Card" } });
    expect(select(COPY.dueDayLabel).value).toBe("28");
  });

  it("saves None as no due day", () => {
    const { onSubmit } = renderDialog({
      card: { dueDay: 28, id: "rewards", name: "Rewards Card" },
    });
    fireEvent.change(select(COPY.dueDayLabel), { target: { value: "" } });
    save();
    const [saved] = onSubmit.mock.calls[0] as [{ dueDay?: number }];
    expect(saved.dueDay).toBeUndefined();
  });

  it("says the accounts haven't loaded", () => {
    renderDialog({ notLoaded: true });
    expect(screen.getByText(COPY.accountsNotLoaded)).toBeDefined();
  });
});
