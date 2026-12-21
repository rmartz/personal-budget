"use client";

import { useState } from "react";

import { CreditCardDialog } from "@/components/credit-cards/CreditCardDialog";
import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { CreateExpenseDialogView } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialogView";
import type { CardAdder } from "@/hooks/use-credit-cards";
import { availableCardId } from "@/lib/credit-cards/available-cards";
import {
  cardBillMatch,
  normalizeExpenseName,
} from "@/lib/credit-cards/card-bill";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  expenseTypeFor,
  type ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";

export interface CreateExpenseInput {
  cardId: string | undefined;
  isFixed: boolean;
  name: string;
  type: ReconciliationExpenseType;
  typicalAmount: number;
}

export interface CreateExpenseDialogProps {
  /** Adds a card from the form's card dialog. */
  cardAdder: CardAdder;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateExpenseInput) => Promise<void>;
}

/** A card being added: to pay this expense, or in its place. */
interface AddingCard {
  initialName: string;
  insteadOfExpense: boolean;
}

export function CreateExpenseDialog({
  cardAdder,
  cards,
  open,
  onOpenChange,
  onSubmit,
}: CreateExpenseDialogProps) {
  const [name, setName] = useState("");
  const [chosenCardId, setChosenCardId] = useState<string>();
  const [isFixed, setIsFixed] = useState(true);
  const [typicalAmount, setTypicalAmount] = useState("");
  const [addingCard, setAddingCard] = useState<AddingCard>();
  const [cardBillDismissedFor, setCardBillDismissedFor] = useState<string>();

  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [typicalAmountError, setTypicalAmountError] = useState<
    string | undefined
  >(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The card can be deleted elsewhere while the dialog is open.
  const cardId = availableCardId(chosenCardId, cards);
  const cardBill =
    cardBillDismissedFor === normalizeExpenseName(name)
      ? undefined
      : cardBillMatch(name, cards);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName("");
      setChosenCardId(undefined);
      setIsFixed(true);
      setTypicalAmount("");
      setAddingCard(undefined);
      setCardBillDismissedFor(undefined);
      setNameError(undefined);
      setTypicalAmountError(undefined);
      setSubmitError(undefined);
    }
    onOpenChange(nextOpen);
  }

  async function handleAddCard(cardName: string) {
    const card = await cardAdder.create(cardName);
    if (addingCard?.insteadOfExpense === true) {
      handleOpenChange(false);
    } else {
      setChosenCardId(card.id);
    }
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(undefined);
    let valid = true;

    if (name.trim() === "") {
      setNameError(CREATE_EXPENSE_DIALOG_COPY.nameRequiredError);
      valid = false;
    } else {
      setNameError(undefined);
    }

    const parsed = Number(typicalAmount);
    if (isNaN(parsed) || parsed <= 0 || !isFinite(parsed)) {
      setTypicalAmountError(CREATE_EXPENSE_DIALOG_COPY.amountInvalidError);
      valid = false;
    } else {
      setTypicalAmountError(undefined);
    }

    if (!valid) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        cardId,
        isFixed,
        name: name.trim(),
        type: expenseTypeFor(cardId),
        typicalAmount: parsed,
      });
      handleOpenChange(false);
    } catch {
      setSubmitError(CREATE_EXPENSE_DIALOG_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <CreateExpenseDialogView
      open={open}
      onOpenChange={handleOpenChange}
      name={name}
      onNameChange={setName}
      cardId={cardId}
      cardBill={cardBill}
      cardDialog={
        <CreditCardDialog
          key={addingCard?.initialName ?? "none"}
          initialName={addingCard?.initialName}
          mustRetry={cardAdder.mustRetry}
          open={addingCard !== undefined}
          onOpenChange={(cardOpen) => {
            if (cardOpen) return;
            setAddingCard(undefined);
            cardAdder.close();
          }}
          onSubmit={({ name: cardName }) => handleAddCard(cardName)}
        />
      }
      cards={cards}
      onAddAsCard={() => {
        setAddingCard({ initialName: name.trim(), insteadOfExpense: true });
      }}
      onAddCard={() => {
        setAddingCard({ initialName: "", insteadOfExpense: false });
      }}
      onCardIdChange={setChosenCardId}
      onDismissCardBill={() => {
        setCardBillDismissedFor(normalizeExpenseName(name));
      }}
      isFixed={isFixed}
      onIsFixedChange={setIsFixed}
      typicalAmount={typicalAmount}
      onTypicalAmountChange={setTypicalAmount}
      nameError={nameError}
      typicalAmountError={typicalAmountError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      isSubmitting={isSubmitting}
    />
  );
}
