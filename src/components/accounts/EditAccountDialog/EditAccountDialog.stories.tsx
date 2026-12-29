import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { EDIT_ACCOUNT_DIALOG_COPY } from "@/components/accounts/EditAccountDialog/EditAccountDialog.copy";
import { EditAccountDialogView } from "@/components/accounts/EditAccountDialog/EditAccountDialogView";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof EditAccountDialogView> = {
  component: EditAccountDialogView,
  title: "Accounts/EditAccountDialog",
};

export default meta;
type Story = StoryObj<typeof EditAccountDialogView>;

const baseProps = {
  isSubmitting: false,
  name: "Pursue Checking",
  nameError: undefined,
  onNameChange: () => undefined,
  onOpenChange: () => undefined,
  onSubmit: () => undefined,
  onTargetFloatChange: () => undefined,
  onTierChange: () => undefined,
  open: true,
  submitError: undefined,
  targetFloat: "2000",
  targetFloatError: undefined,
};

export const CashAccount: Story = {
  args: {
    ...baseProps,
    tier: ReconciliationAccountTier.ShortTerm,
  },
};

export const LongTermAccount: Story = {
  args: {
    ...baseProps,
    name: "Money Market",
    targetFloat: "",
    tier: ReconciliationAccountTier.LongTerm,
  },
};

export const LongTermAccountWithFloat: Story = {
  args: { ...LongTermAccount.args, targetFloat: "750" },
};

export const WithValidationErrors: Story = {
  args: {
    ...baseProps,
    tier: ReconciliationAccountTier.ShortTerm,
    nameError: FORM_ERRORS_COPY.requiredField({
      field: EDIT_ACCOUNT_DIALOG_COPY.nameLabel,
    }),
    targetFloatError: TARGET_FLOAT_FIELD_COPY.invalidError,
  },
};

export const Saving: Story = {
  args: {
    ...baseProps,
    tier: ReconciliationAccountTier.ShortTerm,
    isSubmitting: true,
  },
};

export const LeavingEveryday: Story = {
  args: {
    ...baseProps,
    tier: ReconciliationAccountTier.Reserve,
    tierChange: {
      references: {
        bills: ["Rent", "Electric"],
        cards: ["Rewards Card"],
        reserveCards: [],
      },
    },
  },
};
