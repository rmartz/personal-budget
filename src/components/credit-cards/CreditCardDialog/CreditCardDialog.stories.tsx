import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CREDIT_CARD_DIALOG_COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CreditCardDialogView } from "@/components/credit-cards/CreditCardDialog/CreditCardDialogView";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof CreditCardDialogView> = {
  title: "CreditCards/CreditCardDialog",
  component: CreditCardDialogView,
  args: {
    accounts: [
      {
        id: "checking",
        name: "Pursue Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "thrift",
        name: "Thrift Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "savings",
        name: "Alley Savings",
        tier: ReconciliationAccountTier.Reserve,
      },
    ],
    dueDay: undefined,
    name: "",
    nameError: undefined,
    onDueDayChange: () => undefined,
    onNameChange: () => undefined,
    onOpenChange: () => undefined,
    onPayingAccountChange: () => undefined,
    onReserveAccountChange: () => undefined,
    onSubmit: () => undefined,
    open: true,
    payingAccountId: undefined,
    reserveAccountId: undefined,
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

/**
 * The statement is paid from one Everyday account by the 15th, the charges
 * held in Savings.
 */
export const WithAccounts: Story = {
  args: {
    dueDay: 15,
    isEditing: true,
    name: "Rewards Card",
    payingAccountId: "thrift",
    reserveAccountId: "savings",
  },
};

export const AccountsNotLoaded: Story = {
  args: { accounts: undefined, name: "Rewards Card" },
};
