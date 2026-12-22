import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { LedgerRowActionsView } from "@/components/ledgers/LedgerRowActions";

const meta: Meta<typeof LedgerRowActionsView> = {
  component: LedgerRowActionsView,
  title: "Ledgers/LedgerRowActions",
  args: {
    ledger: {
      id: "ledger-1",
      name: "Groceries",
      cashCap: 300,
      cashBalance: 120,
      investmentBalance: 0,
      goalsCount: 1,
    },
    onEdit: () => Promise.resolve(),
    deleteDialogOpen: false,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteDialogOpenChange: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteMenuClick: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteConfirm: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof LedgerRowActionsView>;

export const Default: Story = {};

export const DeleteDialogOpen: Story = { args: { deleteDialogOpen: true } };

export const DeleteOnlyLedger: Story = {
  args: { deleteDialogOpen: true, isOnlyLedger: true },
};
