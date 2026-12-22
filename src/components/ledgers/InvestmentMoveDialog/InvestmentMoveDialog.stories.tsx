import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  INVESTMENT_MOVE_DIALOG_COPY,
  InvestmentMoveDialogView,
} from "@/components/ledgers/InvestmentMoveDialog";

const meta: Meta<typeof InvestmentMoveDialogView> = {
  component: InvestmentMoveDialogView,
  title: "Ledgers/InvestmentMoveDialog",
  args: {
    open: true,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onClose: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: () => {},
    isSubmitting: false,
    direction: "toInvestments",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDirectionChange: () => {},
    date: "2026-12-15",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDateChange: () => {},
    amount: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onAmountChange: () => {},
    description: "",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDescriptionChange: () => {},
    available: "$2,000.00",
    amountError: undefined,
    submitError: undefined,
  },
};

export default meta;
type Story = StoryObj<typeof InvestmentMoveDialogView>;

export const ToInvestments: Story = {};

export const ToCash: Story = {
  args: { available: "$500.00", direction: "toCash" },
};

export const MoreThanAvailable: Story = {
  args: {
    amount: "600.00",
    amountWarning: INVESTMENT_MOVE_DIALOG_COPY.amountOverAvailableToCash({
      available: "$500.00",
    }),
    available: "$500.00",
    direction: "toCash",
  },
};

export const Submitting: Story = {
  args: { amount: "250.00", isSubmitting: true },
};

export const SubmitFailed: Story = {
  args: {
    amount: "250.00",
    submitError: INVESTMENT_MOVE_DIALOG_COPY.submitError,
  },
};

export const Editing: Story = {
  args: {
    amount: "400.00",
    description: "Rebalance",
    isEditing: true,
  },
};
