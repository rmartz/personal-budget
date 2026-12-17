import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { DataBackupCard } from "@/components/profile/DataBackupCard";

const meta: Meta<typeof DataBackupCard> = {
  component: DataBackupCard,
  title: "Profile/DataBackupCard",
};

export default meta;
type Story = StoryObj<typeof DataBackupCard>;

export const Default: Story = {
  args: {
    onExport: () => Promise.resolve(),
  },
};

/** Click the button to see the in-progress state; it never finishes. */
export const Exporting: Story = {
  args: {
    onExport: () => new Promise(() => undefined),
  },
};

/** Click the button to see the error the card shows when the export fails. */
export const ExportFails: Story = {
  args: {
    onExport: () => Promise.reject(new Error("offline")),
  },
};
