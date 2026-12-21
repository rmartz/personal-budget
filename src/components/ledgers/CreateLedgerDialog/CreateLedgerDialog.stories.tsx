import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent } from "storybook/test";

import { CREATE_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import { CreateLedgerDialog } from "@/components/ledgers/CreateLedgerDialog";

const meta: Meta<typeof CreateLedgerDialog> = {
  component: CreateLedgerDialog,
  title: "Ledgers/CreateLedgerDialog",
  args: {
    open: true,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onClose: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onSubmit: async () => {},
    isSubmitting: false,
  },
};

export default meta;
type Story = StoryObj<typeof CreateLedgerDialog>;

export const Empty: Story = {};

export const Submitting: Story = {
  args: {
    isSubmitting: true,
  },
};

/**
 * A create that may have been saved (the response was lost): the name is
 * locked and it can only be sent again unchanged.
 */
export const MustRetry: Story = {
  args: {
    onSubmit: () => Promise.reject(new TypeError("Failed to fetch")),
  },
  play: async () => {
    await userEvent.type(
      screen.getByLabelText(CREATE_LEDGER_DIALOG_COPY.nameLabel),
      "Groceries",
    );
    await userEvent.click(
      screen.getByRole("button", {
        name: CREATE_LEDGER_DIALOG_COPY.submitButton,
      }),
    );
    await expect(
      await screen.findByRole("button", {
        name: CREATE_LEDGER_DIALOG_COPY.retryButton,
      }),
    ).toBeVisible();
  },
};
