import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { MONTH_BALANCE_DIALOG_COPY } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog.copy";
import { MonthBalanceDialogView } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialogView";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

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
      {
        amount: 480,
        key: "statementBalance",
        label: "Statement balance",
        optional: true,
      },
      {
        amount: 730,
        fallbackKey: "statementBalance",
        hint: "A blank total counts as the statement balance.",
        key: "totalBalance",
        label: "Total balance",
      },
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

/** A required balance left blank. */
export const CannotClear: Story = {
  args: {
    fields: [
      {
        amount: undefined,
        error: FORM_ERRORS_COPY.requiredField({ field: "Balance" }),
        key: "balance",
        label: "Balance",
      },
    ],
  },
};

/** A statement entered, the total left blank: it counts as the statement. */
export const CreditCardTotalFromStatement: Story = {
  args: {
    fields: [
      {
        amount: 480,
        key: "statementBalance",
        label: "Statement balance",
        optional: true,
      },
      {
        amount: undefined,
        fallbackKey: "statementBalance",
        hint: "A blank total counts as the statement balance.",
        key: "totalBalance",
        label: "Total balance",
        placeholderAmount: 480,
      },
    ],
    title: "Rewards Card balances",
  },
};

/** Neither balance entered: the total is required. */
export const CreditCardTotalBlank: Story = {
  args: {
    fields: [
      {
        amount: undefined,
        key: "statementBalance",
        label: "Statement balance",
        optional: true,
      },
      {
        amount: undefined,
        error: FORM_ERRORS_COPY.requiredField({ field: "Total balance" }),
        fallbackKey: "statementBalance",
        hint: "A blank total counts as the statement balance.",
        key: "totalBalance",
        label: "Total balance",
      },
    ],
    title: "Rewards Card balances",
  },
};
