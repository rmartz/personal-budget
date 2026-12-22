import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog.copy";
import { CreateExpenseDialogView } from "@/components/reconcile/CreateExpenseDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof CreateExpenseDialogView> = {
  component: CreateExpenseDialogView,
  title: "Reconcile/CreateExpenseDialog",
};

export default meta;
type Story = StoryObj<typeof CreateExpenseDialogView>;

const baseProps = {
  cardId: undefined,
  cards: [{ id: "rewards", name: "Rewards Card" }],
  onCardIdChange: () => undefined,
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

export const WithValidationErrors: Story = {
  args: {
    ...baseProps,
    nameError: FORM_ERRORS_COPY.requiredField({
      field: CREATE_EXPENSE_DIALOG_COPY.nameLabel,
    }),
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
