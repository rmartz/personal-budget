import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { MONTH_BALANCE_DIALOG_COPY } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog.copy";
import { MonthBalanceDialogView } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialogView";

const meta: Meta<typeof MonthBalanceDialogView> = {
  component: MonthBalanceDialogView,
  title: "MonthBalance/MonthBalanceDialog",
  args: {
    fields: [{ amount: 2450.12, key: "balance", label: "Balance" }],
    monthLabel: "December 2026",
    onAmountChange: () => undefined,
    onClose: () => undefined,
    onSubmit: () => undefined,
    title: "Pursue Checking balance",
  },
};

export default meta;
type Story = StoryObj<typeof MonthBalanceDialogView>;

/** An account's balance, filled in from this month's stored one. */
export const Account: Story = {};

/** Nothing entered for this month yet. */
export const NoBalanceYet: Story = {
  args: {
    fields: [{ amount: undefined, key: "balance", label: "Balance" }],
  },
};

/** A card has both of Reconcile's balances. */
export const CreditCard: Story = {
  args: {
    fields: [
      { amount: 480, key: "statementBalance", label: "Statement balance" },
      { amount: undefined, key: "totalBalance", label: "Total balance" },
    ],
    title: "Rewards Card balances",
  },
};

export const Holding: Story = {
  args: {
    fields: [
      {
        amount: 6400,
        key: "value",
        label: "Current value",
        nonNegative: true,
      },
    ],
    title: "US Stocks value",
  },
};

export const Saving: Story = {
  args: { isSubmitting: true },
};

export const SaveFailed: Story = {
  args: { submitError: MONTH_BALANCE_DIALOG_COPY.saveError },
};

/** The month ended while the dialog was open: only closing is left. */
export const MonthClosed: Story = {
  args: {
    isSaveBlocked: true,
    submitError: MONTH_BALANCE_DIALOG_COPY.monthClosedError("December 2026"),
  },
};

/** This month's figures couldn't be loaded: the fields start blank. */
export const LoadFailed: Story = {
  args: {
    fields: [{ amount: undefined, key: "balance", label: "Balance" }],
    loadFailed: true,
  },
};

/** A recorded balance was blanked: it can only be cleared on Reconcile. */
export const CannotClear: Story = {
  args: {
    fields: [
      {
        amount: undefined,
        error: MONTH_BALANCE_DIALOG_COPY.cannotClearError,
        key: "balance",
        label: "Balance",
      },
    ],
  },
};

/** A card with neither balance entered: one of them is needed. */
export const CreditCardBothBlank: Story = {
  args: {
    fields: [
      {
        amount: undefined,
        key: "statementBalance",
        label: "Statement balance",
      },
      { amount: undefined, key: "totalBalance", label: "Total balance" },
    ],
    submitError: MONTH_BALANCE_DIALOG_COPY.requiredOneError,
    title: "Rewards Card balances",
  },
};
