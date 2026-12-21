import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { CreateExpenseDialogView } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialogView";

const meta: Meta<typeof CreateExpenseDialogView> = {
  component: CreateExpenseDialogView,
  title: "Reconcile/CreateExpenseDialog",
};

export default meta;
type Story = StoryObj<typeof CreateExpenseDialogView>;

const baseProps = {
  cardId: undefined,
  cards: [{ id: "rewards", name: "Rewards Card" }],
  onAddAsCard: () => undefined,
  onAddCard: () => undefined,
  onCardIdChange: () => undefined,
  onDismissCardBill: () => undefined,
  open: true,
  onOpenChange: () => undefined,
  name: "",
  onNameChange: () => undefined,
  typicalAmount: "",
  onTypicalAmountChange: () => undefined,
  nameError: undefined,
  typicalAmountError: undefined,
  submitError: undefined,
  onSubmit: () => undefined,
  isFixed: true,
  isSubmitting: false,
  onIsFixedChange: () => undefined,
};

export const Blank: Story = { args: baseProps };

export const NoCards: Story = { args: { ...baseProps, cards: [] } };

export const Varies: Story = { args: { ...baseProps, isFixed: false } };

export const ChargedToCard: Story = {
  args: { ...baseProps, cardId: "rewards" },
};

export const LooksLikeCardBill: Story = {
  args: { ...baseProps, cardBill: "card-bill", name: "Credit card bill" },
};

export const NamesExistingCard: Story = {
  args: { ...baseProps, cardBill: "existing-card", name: "Rewards Card" },
};

export const WithValidationErrors: Story = {
  args: {
    ...baseProps,
    nameError: CREATE_EXPENSE_DIALOG_COPY.nameRequiredError,
    typicalAmountError: CREATE_EXPENSE_DIALOG_COPY.amountInvalidError,
  },
};

export const Submitting: Story = {
  args: {
    ...baseProps,
    name: "Rent",
    typicalAmount: "450",
    isSubmitting: true,
  },
};
