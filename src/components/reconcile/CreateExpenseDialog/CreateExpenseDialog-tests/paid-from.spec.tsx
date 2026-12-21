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
import type { CardAdder } from "@/hooks/use-credit-cards";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

afterEach(cleanup);

const rewards = { id: "rewards", name: "Rewards Card" };
const travel = { id: "travel", name: "Travel Card" };

function makeCardAdder(overrides: Partial<CardAdder> = {}): CardAdder {
  return { close: vi.fn(), create: vi.fn(), mustRetry: false, ...overrides };
}

function dialog(cards: CreditCard[], cardAdder: CardAdder, onSubmit = vi.fn()) {
  return (
    <CreateExpenseDialog
      cardAdder={cardAdder}
      cards={cards}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      open
    />
  );
}

async function openCardForm() {
  fireEvent.change(screen.getByLabelText(EXPENSE_PAID_FROM_FIELD_COPY.label), {
    target: {
      value: screen
        .getByRole("option", { name: EXPENSE_PAID_FROM_FIELD_COPY.addCard })
        .getAttribute("value"),
    },
  });
  return within(
    await screen.findByRole("dialog", {
      name: CREDIT_CARD_DIALOG_COPY.addTitle,
    }),
  );
}

async function waitForCardFormToClose() {
  await waitFor(() => {
    expect(
      screen.queryByRole("dialog", { name: CREDIT_CARD_DIALOG_COPY.addTitle }),
    ).toBeNull();
  });
}

describe("CreateExpenseDialog — Paid from", () => {
  it("charges the expense to a card added from the form", async () => {
    const cardAdder = makeCardAdder({
      create: vi.fn().mockResolvedValue(travel),
    });
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(dialog([rewards], cardAdder, onSubmit));
    fireEvent.change(screen.getByLabelText(COPY.nameLabel), {
      target: { value: "Streaming" },
    });
    fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
      target: { value: "15" },
    });
    const cardForm = await openCardForm();
    fireEvent.change(
      cardForm.getByLabelText(CREDIT_CARD_DIALOG_COPY.nameLabel),
      { target: { value: "Travel Card" } },
    );
    fireEvent.click(
      cardForm.getByRole("button", {
        name: CREDIT_CARD_DIALOG_COPY.submitButton,
      }),
    );
    await waitForCardFormToClose();
    // The new card joins the list the page passes in.
    rerender(dialog([rewards, travel], cardAdder, onSubmit));
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ cardId: "travel" }),
      );
    });
  });

  it("tells the card adder when the card form is cancelled", async () => {
    const cardAdder = makeCardAdder();
    render(dialog([rewards], cardAdder));
    const cardForm = await openCardForm();
    fireEvent.click(
      cardForm.getByRole("button", {
        name: CREDIT_CARD_DIALOG_COPY.cancelButton,
      }),
    );
    await waitForCardFormToClose();
    expect(cardAdder.close).toHaveBeenCalledOnce();
  });

  it("offers only to send again a card that may have been saved", async () => {
    render(dialog([rewards], makeCardAdder({ mustRetry: true })));
    const cardForm = await openCardForm();
    expect(
      cardForm.getByRole("button", {
        name: CREDIT_CARD_DIALOG_COPY.retryButton,
      }),
    ).toBeDefined();
  });
});
