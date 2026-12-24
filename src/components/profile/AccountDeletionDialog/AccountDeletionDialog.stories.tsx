import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent } from "storybook/test";

import {
  ACCOUNT_DELETION_DIALOG_COPY,
  AccountDeletionDialog,
} from "@/components/profile/AccountDeletionDialog";

// The dialog renders in a portal, outside the story's canvas.
async function typeAndDelete() {
  await userEvent.type(
    await screen.findByLabelText(
      ACCOUNT_DELETION_DIALOG_COPY.confirmLabel({ word: "delete" }),
    ),
    "delete",
  );
  await userEvent.click(
    screen.getByRole("button", {
      name: ACCOUNT_DELETION_DIALOG_COPY.confirmButton,
    }),
  );
}

const meta: Meta<typeof AccountDeletionDialog> = {
  args: {
    onDelete: () => Promise.resolve("deleted"),
    onExport: () => Promise.resolve("personal-budget-export.json"),
    onOpenChange: () => undefined,
    onReauthenticate: () => Promise.resolve(),
    onSignInAgain: () => undefined,
    open: true,
    reauthMethod: "password",
  },
  component: AccountDeletionDialog,
  title: "Profile/AccountDeletionDialog",
};

export default meta;
type Story = StoryObj<typeof AccountDeletionDialog>;

export const Default: Story = {};

/** The word is typed, so the destructive button is enabled. */
export const Confirmed: Story = {
  play: async () => {
    await userEvent.type(
      await screen.findByLabelText(
        ACCOUNT_DELETION_DIALOG_COPY.confirmLabel({ word: "delete" }),
      ),
      "delete",
    );
  },
};

/** The last sign-in was too old: a password account signs in again. */
export const PasswordSignInAgain: Story = {
  args: { onDelete: () => Promise.resolve("sign-in-required") },
  play: async () => {
    await typeAndDelete();
    await expect(
      await screen.findByLabelText(ACCOUNT_DELETION_DIALOG_COPY.passwordLabel),
    ).toBeVisible();
  },
};

/** A Google account signs in again with the popup. */
export const GoogleSignInAgain: Story = {
  args: {
    onDelete: () => Promise.resolve("sign-in-required"),
    reauthMethod: "google",
  },
  play: typeAndDelete,
};

/** Any other sign-in, such as a local test user, signs out and back in. */
export const SignOutAndBackIn: Story = {
  args: {
    onDelete: () => Promise.resolve("sign-in-required"),
    reauthMethod: "sign-in-again",
  },
  play: typeAndDelete,
};

/** A step failed: the account is locked until the deletion is retried. */
export const Failed: Story = {
  args: { onDelete: () => Promise.resolve("failed") },
  play: async () => {
    await typeAndDelete();
    await expect(await screen.findByRole("alert")).toHaveTextContent(
      ACCOUNT_DELETION_DIALOG_COPY.failed,
    );
  },
};
