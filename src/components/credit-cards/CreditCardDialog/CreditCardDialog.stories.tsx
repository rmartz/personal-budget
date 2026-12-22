import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CreditCardDialogView } from "@/components/credit-cards/CreditCardDialog/CreditCardDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof CreditCardDialogView> = {
  title: "CreditCards/CreditCardDialog",
  component: CreditCardDialogView,
  args: {
    name: "",
    nameError: undefined,
    onNameChange: () => undefined,
    onOpenChange: () => undefined,
    onSubmit: () => undefined,
    open: true,
    submitError: undefined,
  },
};

export default meta;

type Story = StoryObj<typeof CreditCardDialogView>;

export const Add: Story = {};

export const Edit: Story = { args: { isEditing: true, name: "Rewards Card" } };

export const NameRequired: Story = {
  args: {
    nameError: FORM_ERRORS_COPY.requiredField({
      field: CREDIT_CARD_DIALOG_COPY.nameLabel,
    }),
  },
};

export const Submitting: Story = {
  args: { isSubmitting: true, name: "Rewards Card" },
};

export const SubmitFailed: Story = {
  args: {
    name: "Rewards Card",
    submitError: CREDIT_CARD_DIALOG_COPY.submitError,
  },
};

/** An add that may have been saved: it can only be sent again unchanged. */
export const MustRetry: Story = {
  args: {
    mustRetry: true,
    name: "Rewards Card",
    submitError: CREDIT_CARD_DIALOG_COPY.unclearAddError,
  },
};
