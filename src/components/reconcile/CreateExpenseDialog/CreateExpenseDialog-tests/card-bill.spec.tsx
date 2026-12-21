import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CreateExpenseDialog } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog";
import { CREATE_EXPENSE_DIALOG_COPY as COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";

afterEach(cleanup);

const billName = "Credit card bill";
const billCard = { id: "store", name: billName };

function renderDialog() {
  const onAddCard = vi.fn().mockResolvedValue(billCard);
  const cardAdder = { close: vi.fn(), create: onAddCard, mustRetry: false };
  const onOpenChange = vi.fn();
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <CreateExpenseDialog
      cards={[{ id: "rewards", name: "Rewards Card" }]}
      cardAdder={cardAdder}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      open
    />,
  );
  return { onAddCard, onOpenChange, onSubmit };
}

function enterName(name: string) {
  fireEvent.change(screen.getByLabelText(COPY.nameLabel), {
    target: { value: name },
  });
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

async function saveCardForm() {
  const form = within(
    await screen.findByRole("dialog", {
      name: CREDIT_CARD_DIALOG_COPY.addTitle,
    }),
  );
  fireEvent.click(
    form.getByRole("button", { name: CREDIT_CARD_DIALOG_COPY.submitButton }),
  );
}

describe("CreateExpenseDialog — a name that reads like a card's bill", () => {
  it("prompts to add it as a card", () => {
    renderDialog();
    enterName(billName);
    expect(screen.getByText(COPY.cardBillNote)).toBeDefined();
  });

  it("prompts when the name is one of the user's cards", () => {
    renderDialog();
    enterName("rewards card");
    expect(screen.getByText(COPY.existingCardNote)).toBeDefined();
  });

  it("stops prompting once told it isn't a card's bill", () => {
    renderDialog();
    enterName(billName);
    click(COPY.keepAsExpenseButton);
    expect(screen.queryByText(COPY.cardBillNote)).toBeNull();
  });

  it("prompts again for a different name", () => {
    renderDialog();
    enterName(billName);
    click(COPY.keepAsExpenseButton);
    enterName("Card payment");
    expect(screen.getByText(COPY.cardBillNote)).toBeDefined();
  });

  it("stays dismissed when only the name's case or spacing changes", () => {
    renderDialog();
    enterName(billName);
    click(COPY.keepAsExpenseButton);
    enterName("credit  card BILL");
    expect(screen.queryByText(COPY.cardBillNote)).toBeNull();
  });

  it("starts the card form with the name", async () => {
    renderDialog();
    enterName(`  ${billName} `);
    click(COPY.addAsCardButton);
    const form = within(
      await screen.findByRole("dialog", {
        name: CREDIT_CARD_DIALOG_COPY.addTitle,
      }),
    );
    expect(
      form.getByLabelText<HTMLInputElement>(CREDIT_CARD_DIALOG_COPY.nameLabel)
        .value,
    ).toBe(billName);
  });

  it("adds the card instead of the expense", async () => {
    const { onAddCard, onSubmit } = renderDialog();
    enterName(billName);
    click(COPY.addAsCardButton);
    await saveCardForm();
    await waitFor(() => {
      expect(onAddCard).toHaveBeenCalledExactlyOnceWith(billName);
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("stays open when the card can't be added", async () => {
    const { onAddCard, onOpenChange } = renderDialog();
    onAddCard.mockRejectedValue(new Error("offline"));
    enterName(billName);
    click(COPY.addAsCardButton);
    await saveCardForm();
    await screen.findByText(CREDIT_CARD_DIALOG_COPY.submitError);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("closes once the card is added", async () => {
    const { onOpenChange } = renderDialog();
    enterName(billName);
    click(COPY.addAsCardButton);
    await saveCardForm();
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});
