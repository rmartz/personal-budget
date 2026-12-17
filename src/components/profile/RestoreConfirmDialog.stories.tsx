import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { RestoreConfirmDialog } from "@/components/profile/RestoreConfirmDialog";

const meta: Meta<typeof RestoreConfirmDialog> = {
  args: {
    exportedAt: "Dec 16, 2026, 10:00 AM",
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onCancel: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onConfirm: () => {},
  },
  component: RestoreConfirmDialog,
  title: "Profile/RestoreConfirmDialog",
};

export default meta;
type Story = StoryObj<typeof RestoreConfirmDialog>;

/** Click Export current data first to see the note naming the file. */
export const Default: Story = {
  args: {
    onExport: () => Promise.resolve("personal-budget-export-2026-12-16.json"),
  },
};

/** Click Export current data first: confirming stays disabled meanwhile. */
export const Exporting: Story = {
  args: {
    onExport: () => new Promise(() => undefined),
  },
};

/** Click Export current data first to see the export fail. */
export const ExportFails: Story = {
  args: {
    onExport: () => Promise.reject(new Error("offline")),
  },
};
