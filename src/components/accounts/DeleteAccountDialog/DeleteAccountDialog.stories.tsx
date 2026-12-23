import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { DeleteAccountDialogView } from "@/components/accounts/DeleteAccountDialog";

const meta: Meta<typeof DeleteAccountDialogView> = {
  component: DeleteAccountDialogView,
  title: "Accounts/DeleteAccountDialog",
};

export default meta;
type Story = StoryObj<typeof DeleteAccountDialogView>;

const baseProps = {
  accountName: "Pursue Checking",
  deleteError: undefined,
  references: { cards: [], expenses: [] },
  isDeleting: false,
  onConfirm: () => undefined,
  onOpenChange: () => undefined,
  open: true,
};

export const Default: Story = {
  args: baseProps,
};

export const Deleting: Story = {
  args: {
    ...baseProps,
    isDeleting: true,
  },
};

export const WithError: Story = {
  args: {
    ...baseProps,
    deleteError: "Failed to delete account. Please try again.",
  },
};

export const PaysExpensesAndCards: Story = {
  args: {
    ...baseProps,
    references: { cards: ["Rewards Card"], expenses: ["Rent", "Electric"] },
  },
};

export const ReferencesLoading: Story = {
  args: { ...baseProps, references: undefined },
};
