import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { CreateAccountDialogView } from "@/components/accounts/CreateAccountDialog/CreateAccountDialogView";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof CreateAccountDialogView> = {
  component: CreateAccountDialogView,
  title: "Accounts/CreateAccountDialog",
  args: {
    open: true,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onOpenChange: () => {},
    name: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onNameChange: () => {},
    accountType: undefined,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAccountTypeChange: () => {},
    targetFloat: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onTargetFloatChange: () => {},
    startingBalance: undefined,
    onStartingBalanceChange: () => undefined,
    nameError: undefined,
    accountTypeError: undefined,
    targetFloatError: undefined,
    submitError: undefined,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
    isSubmitting: false,
  },
};

export default meta;
type Story = StoryObj<typeof CreateAccountDialogView>;

export const EmptyForm: Story = {};

export const ShortTermForm: Story = {
  args: {
    name: "Pursue Checking",
    accountType: ReconciliationAccountTier.ShortTerm,
    targetFloat: "2000",
  },
};

export const WithStartingBalance: Story = {
  args: { ...ShortTermForm.args, startingBalance: 1250.5 },
};

export const ReserveForm: Story = {
  args: {
    name: "High-Yield Savings",
    accountType: ReconciliationAccountTier.Reserve,
    targetFloat: "10000",
  },
};

export const LongTermForm: Story = {
  args: {
    name: "Money Market",
    accountType: ReconciliationAccountTier.LongTerm,
  },
};

export const ValidationErrors: Story = {
  args: {
    nameError: FORM_ERRORS_COPY.requiredField({
      field: CREATE_ACCOUNT_DIALOG_COPY.nameLabel,
    }),
    accountTypeError: FORM_ERRORS_COPY.requiredField({
      field: CREATE_ACCOUNT_DIALOG_COPY.typeLabel,
    }),
  },
};

export const TargetFloatError: Story = {
  args: {
    name: "Checking",
    accountType: ReconciliationAccountTier.ShortTerm,
    targetFloatError: TARGET_FLOAT_FIELD_COPY.invalidError,
  },
};

export const SubmitError: Story = {
  args: {
    name: "Pursue Checking",
    accountType: ReconciliationAccountTier.ShortTerm,
    targetFloat: "2000",
    submitError: "Failed to add account. Please try again.",
  },
};

export const MonthClosedError: Story = {
  args: {
    ...WithStartingBalance.args,
    submitError: CREATE_ACCOUNT_DIALOG_COPY.monthClosedError,
  },
};

export const Submitting: Story = {
  args: {
    name: "Pursue Checking",
    accountType: ReconciliationAccountTier.ShortTerm,
    targetFloat: "2000",
    isSubmitting: true,
  },
};

/** An add that may have been saved: it can only be sent again unchanged. */
export const MustRetry: Story = {
  args: {
    accountType: ReconciliationAccountTier.ShortTerm,
    mustRetry: true,
    name: "Pursue Checking",
    startingBalance: 1250,
    submitError: CREATE_ACCOUNT_DIALOG_COPY.unclearError,
    targetFloat: "500",
  },
};
