import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/CreditCardDialog.copy";
import { CreateExpenseDialog } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog";
import { CREATE_EXPENSE_DIALOG_COPY as COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";

afterEach(cleanup);

const visa = { id: "visa", name: "Visa bill" };

function renderDialog() {
  const onAddCard = vi.fn().mockResolvedValue(visa);
  const onOpenChange = vi.fn();
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <CreateExpenseDialog
      cards={[{ id: "rewards", name: "Rewards Card" }]}
      onAddCard={onAddCard}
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
    enterName("Visa bill");
    expect(screen.getByText(COPY.cardBillNote)).toBeDefined();
  });

  it("prompts when the name is one of the user's cards", () => {
    renderDialog();
    enterName("rewards card");
    expect(screen.getByText(COPY.existingCardNote)).toBeDefined();
  });

  it("stops prompting once told it isn't a card's bill", () => {
    renderDialog();
    enterName("Visa bill");
    click(COPY.keepAsExpenseButton);
    expect(screen.queryByText(COPY.cardBillNote)).toBeNull();
  });

  it("starts the card form with the name", async () => {
    renderDialog();
    enterName("  Visa bill ");
    click(COPY.addAsCardButton);
    const form = within(
      await screen.findByRole("dialog", {
        name: CREDIT_CARD_DIALOG_COPY.addTitle,
      }),
    );
    expect(
      form.getByLabelText<HTMLInputElement>(CREDIT_CARD_DIALOG_COPY.nameLabel)
        .value,
    ).toBe("Visa bill");
  });

  it("adds the card instead of the expense", async () => {
    const { onAddCard, onSubmit } = renderDialog();
    enterName("Visa bill");
    click(COPY.addAsCardButton);
    await saveCardForm();
    await waitFor(() => {
      expect(onAddCard).toHaveBeenCalledExactlyOnceWith("Visa bill");
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("closes once the card is added", async () => {
    const { onOpenChange } = renderDialog();
    enterName("Visa bill");
    click(COPY.addAsCardButton);
    await saveCardForm();
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});
