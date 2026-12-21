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
import { EXPENSE_PAID_FROM_FIELD_COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { CreateExpenseDialog } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog";
import { CREATE_EXPENSE_DIALOG_COPY as COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

afterEach(cleanup);

const rewards = { id: "rewards", name: "Rewards Card" };
const travel = { id: "travel", name: "Travel Card" };

function dialog(cards: CreditCard[], create = vi.fn()) {
  return (
    <CreateExpenseDialog
      cardAdder={{ close: vi.fn(), create, mustRetry: false }}
      cards={cards}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      open
    />
  );
}

const onSubmit = vi.fn().mockResolvedValue(undefined);

async function addCardFromForm(name: string) {
  fireEvent.change(screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label), {
    target: {
      value: screen
        .getByRole("option", { name: EXPENSE_PAID_FROM_FIELD_COPY.addCard })
        .getAttribute("value"),
    },
  });
  const cardForm = within(
    await screen.findByRole("dialog", {
      name: CREDIT_CARD_DIALOG_COPY.addTitle,
    }),
  );
  fireEvent.change(cardForm.getByLabelText(CREDIT_CARD_DIALOG_COPY.nameLabel), {
    target: { value: name },
  });
  fireEvent.click(
    cardForm.getByRole("button", {
      name: CREDIT_CARD_DIALOG_COPY.submitButton,
    }),
  );
  await waitFor(() => {
    expect(
      screen.queryByRole("dialog", { name: CREDIT_CARD_DIALOG_COPY.addTitle }),
    ).toBeNull();
  });
}

describe("CreateExpenseDialog — Paid from", () => {
  it("charges the expense to a card added from the form", async () => {
    const create = vi.fn().mockResolvedValue(travel);
    const { rerender } = render(dialog([rewards], create));
    fireEvent.change(screen.getByLabelText(COPY.nameLabel), {
      target: { value: "Streaming" },
    });
    fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
      target: { value: "15" },
    });
    await addCardFromForm("Travel Card");
    // The new card joins the list the page passes in.
    rerender(dialog([rewards, travel], create));
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ cardId: "travel" }),
      );
    });
  });
});
