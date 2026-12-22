import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen } from "storybook/test";

import {
  AlertDialogBackdrop,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DialogBackdrop,
  DialogContent,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Dialogs at phone width keep an even margin from both screen edges (#987),
 * and stay at their maximum width on wider screens.
 */
const meta: Meta = {
  title: "UI/Dialog/Layout",
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj;

const PHONE_VIEWPORT = {
  globals: { viewport: { value: "phone375" } },
  parameters: {
    viewport: {
      options: {
        phone375: {
          name: "Phone (375px)",
          styles: { height: "812px", width: "375px" },
          type: "mobile",
        },
      },
    },
  },
};

/** Both side margins are at least 16px and equal. */
async function expectSideMargins(popup: HTMLElement) {
  const { left, right } = popup.getBoundingClientRect();
  const viewportWidth = popup.ownerDocument.documentElement.clientWidth;
  await expect(left).toBeGreaterThanOrEqual(16);
  await expect(Math.abs(left - (viewportWidth - right))).toBeLessThanOrEqual(1);
}

export const DialogPopupOnPhone: Story = {
  ...PHONE_VIEWPORT,
  render: () => (
    <DialogRoot open>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>Dialog Popup</DialogTitle>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  ),
  play: async () => {
    await expectSideMargins(await screen.findByRole("dialog"));
  },
};

export const DialogContentOnPhone: Story = {
  ...PHONE_VIEWPORT,
  render: () => (
    <DialogRoot open>
      <DialogContent>
        <DialogTitle>Dialog Content</DialogTitle>
      </DialogContent>
    </DialogRoot>
  ),
  play: async () => {
    await expectSideMargins(await screen.findByRole("dialog"));
  },
};

export const AlertDialogPopupOnPhone: Story = {
  ...PHONE_VIEWPORT,
  render: () => (
    <AlertDialogRoot open>
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>Alert Dialog Popup</AlertDialogTitle>
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  ),
  play: async () => {
    await expectSideMargins(await screen.findByRole("alertdialog"));
  },
};

/** On a wide screen the popup keeps its 28rem maximum width. */
export const DialogPopupOnDesktop: Story = {
  globals: { viewport: { value: "desktop1280" } },
  parameters: {
    viewport: {
      options: {
        desktop1280: {
          name: "Desktop (1280px)",
          styles: { height: "800px", width: "1280px" },
          type: "desktop",
        },
      },
    },
  },
  render: DialogPopupOnPhone.render,
  play: async () => {
    const popup = await screen.findByRole("dialog");
    await expect(popup.getBoundingClientRect().width).toBe(448);
  },
};
