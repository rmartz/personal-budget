import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { HOLDING_DIALOG_COPY } from "@/components/investments/HoldingDialog/HoldingDialog.copy";
import { HoldingDialogView } from "@/components/investments/HoldingDialog/HoldingDialogView";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof HoldingDialogView> = {
  component: HoldingDialogView,
  title: "Investments/HoldingDialog",
  args: {
    accounts: [
      {
        id: "thrift",
        name: "Thrift Checking",
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        id: "mm",
        name: "Money Market",
        tier: ReconciliationAccountTier.LongTerm,
      },
    ],
    name: "US Stocks",
    onClose: () => undefined,
    onNameChange: () => undefined,
    onSettlementAccountChange: () => undefined,
    onSubmit: () => undefined,
    onTargetPercentChange: () => undefined,
    settlementAccountId: undefined,
    targetPercent: "60",
    title: HOLDING_DIALOG_COPY.editTitle,
  },
};

export default meta;
type Story = StoryObj<typeof HoldingDialogView>;

/** Adding offers an optional current value for this month's Reconcile (#1132). */
export const Add: Story = {
  args: {
    name: "",
    onCurrentValueChange: () => undefined,
    targetPercent: "",
    title: HOLDING_DIALOG_COPY.addTitle,
  },
};

export const AddWithCurrentValue: Story = {
  args: {
    currentValue: 6400,
    name: "US Stocks",
    onCurrentValueChange: () => undefined,
    title: HOLDING_DIALOG_COPY.addTitle,
  },
};

/** The holding was added, but its value wasn't saved: saving again retries it. */
export const CurrentValueSaveFailed: Story = {
  args: {
    currentValue: 6400,
    isHoldingSaved: true,
    onCurrentValueChange: () => undefined,
    submitError: HOLDING_DIALOG_COPY.currentValueSaveError,
    title: HOLDING_DIALOG_COPY.addTitle,
  },
};

export const Edit: Story = {};

export const WithValidationErrors: Story = {
  args: {
    name: "",
    nameError: FORM_ERRORS_COPY.requiredField({
      field: HOLDING_DIALOG_COPY.nameLabel,
    }),
    targetPercent: "120",
    targetPercentError: HOLDING_DIALOG_COPY.targetPercentInvalidError,
  },
};

export const Saving: Story = {
  args: { isSubmitting: true },
};

export const SaveFailed: Story = {
  args: { submitError: HOLDING_DIALOG_COPY.submitError },
};

/** The holding was added, but its month closed first: only closing is left. */
export const MonthClosed: Story = {
  args: {
    currentValue: 6400,
    isHoldingSaved: true,
    isSaveBlocked: true,
    onCurrentValueChange: () => undefined,
    submitError: HOLDING_DIALOG_COPY.monthClosedError,
    title: HOLDING_DIALOG_COPY.addTitle,
  },
};

/** Buys for this holding come out of the account chosen here (#1186). */
export const SettlesThroughAccount: Story = {
  args: { settlementAccountId: "thrift" },
};
