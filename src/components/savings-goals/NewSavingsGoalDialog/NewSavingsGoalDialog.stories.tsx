import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen } from "storybook/test";

import { GOAL_LEDGER_FIELD_COPY } from "@/components/savings-goals/copy";
import { NEW_SAVINGS_GOAL_DIALOG_COPY } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialog.copy";
import { NewSavingsGoalDialogView } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

const meta: Meta<typeof NewSavingsGoalDialogView> = {
  component: NewSavingsGoalDialogView,
  title: "Savings Goals/NewSavingsGoalDialog",
  args: {
    open: true,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onOpenChange: () => {},
    name: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onNameChange: () => {},
    targetAmount: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onTargetAmountChange: () => {},

    nameError: undefined,
    targetAmountError: undefined,
    submitError: undefined,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
    isSubmitting: false,
  },
};

export default meta;
type Story = StoryObj<typeof NewSavingsGoalDialogView>;

export const EmptyForm: Story = {};

export const ValidationErrors: Story = {
  args: {
    nameError: FORM_ERRORS_COPY.requiredField({
      field: NEW_SAVINGS_GOAL_DIALOG_COPY.nameLabel,
    }),
    targetAmountError: NEW_SAVINGS_GOAL_DIALOG_COPY.targetAmountError,
    targetAmount: "-100",
  },
};

export const SubmitError: Story = {
  args: {
    name: "Emergency Fund",
    targetAmount: "5000",
    submitError: NEW_SAVINGS_GOAL_DIALOG_COPY.submitError,
  },
};

export const Submitting: Story = {
  args: {
    name: "Emergency Fund",
    targetAmount: "5000",
    isSubmitting: true,
  },
};

export const SeveralPurchases: Story = {
  args: {
    name: "Vacation",
    targetAmount: "3000",
  },
};

/** A target above the ledger's cash cap shows the warning under it. */
export const AboveCashCap: Story = {
  args: {
    ledger: { cashCap: 1000, name: "Car Maintenance" },
    name: "New car",
    targetAmount: "1500",
  },
};

/** "Already saved" (#849): money the ledger holds that no goal does. */
export const WithAlreadySaved: Story = {
  args: {
    name: "Trip",
    targetAmount: "2000",
    freeMoney: 1200,
    alreadySaved: 500,
    onAlreadySavedChange: () => undefined,
  },
};

export const NoFreeMoney: Story = {
  args: {
    name: "Trip",
    targetAmount: "2000",
    freeMoney: 0,
    onAlreadySavedChange: () => undefined,
  },
};

/**
 * Opened from the Goals page (#1115): the goal's ledger is picked in the
 * dialog, and the ledger and free money are the picked ledger's.
 */
export const WithLedgerPicker: Story = {
  args: {
    name: "New car",
    targetAmount: "1500",
    ledger: { cashCap: 1000, name: "Car Maintenance" },
    freeMoney: 400,
    onAlreadySavedChange: () => undefined,
    ledgerPicker: {
      ledgerId: "ledger-cars",
      ledgers: [
        { cashCap: undefined, id: "ledger-general", name: "General" },
        { cashCap: 1000, id: "ledger-cars", name: "Car Maintenance" },
      ],
      onLedgerChange: () => undefined,
    },
  },
};

/**
 * Opened from the Goals page by someone with one ledger: there is nothing to
 * pick, so the dialog asks for no ledger and the goal goes in that one.
 */
export const SingleLedger: Story = {
  args: {
    name: "New car",
    targetAmount: "1500",
    ledger: { cashCap: 1000, name: "Car Maintenance" },
    freeMoney: 400,
    onAlreadySavedChange: () => undefined,
  },
  play: async () => {
    await expect(
      screen.queryByLabelText(GOAL_LEDGER_FIELD_COPY.label),
    ).toBeNull();
  },
};
