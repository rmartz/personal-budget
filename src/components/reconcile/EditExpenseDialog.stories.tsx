import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { EDIT_EXPENSE_DIALOG_COPY } from "@/components/reconcile/EditExpenseDialog.copy";
import { EditExpenseDialogView } from "@/components/reconcile/EditExpenseDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof EditExpenseDialogView> = {
  component: EditExpenseDialogView,
  title: "Reconcile/EditExpenseDialog",
};

export default meta;
type Story = StoryObj<typeof EditExpenseDialogView>;

const baseProps = {
  cardId: undefined,
  cards: [{ id: "rewards", name: "Rewards Card" }],
  onCardIdChange: () => undefined,
  isFixed: false,
  isSubmitting: false,
  onIsFixedChange: () => undefined,
  name: "Electric bill",
  nameError: undefined,
  onNameChange: () => undefined,
  onOpenChange: () => undefined,
  onSubmit: () => undefined,
  onTypicalAmountChange: () => undefined,
  open: true,
  submitError: undefined,
  typicalAmount: "120",
  typicalAmountError: undefined,
};

export const NotCharged: Story = { args: baseProps };

export const SameEveryMonth: Story = {
  args: { ...baseProps, isFixed: true, name: "Rent", typicalAmount: "1800" },
};

export const ChargedToCard: Story = {
  args: { ...baseProps, cardId: "rewards" },
};

export const WithValidationErrors: Story = {
  args: {
    ...baseProps,
    nameError: FORM_ERRORS_COPY.requiredField({
      field: EDIT_EXPENSE_DIALOG_COPY.nameLabel,
    }),
    typicalAmountError: EDIT_EXPENSE_DIALOG_COPY.amountInvalidError,
  },
};

export const Saving: Story = {
  args: {
    ...baseProps,
    isSubmitting: true,
  },
};
