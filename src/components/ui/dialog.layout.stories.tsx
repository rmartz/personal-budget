import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, screen, userEvent } from "storybook/test";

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
 * and stay at their maximum width on wider screens. They are anchored to the
 * top, so a note that appears grows them downward without moving the fields
 * above it, and a dialog taller than the screen scrolls inside it (#1217).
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

/** A form that grows by a tall note when its button is pressed. */
function GrowingDialog() {
  const [grown, setGrown] = useState(false);
  return (
    <DialogRoot open>
      <DialogContent>
        <DialogTitle>Growing dialog</DialogTitle>
        <button
          type="button"
          onClick={() => {
            setGrown(true);
          }}
        >
          Grow
        </button>
        {grown && <div style={{ height: 120 }} />}
      </DialogContent>
    </DialogRoot>
  );
}

/** A note that appears grows the dialog downward: the button stays put. */
export const GrowingDialogOnPhone: Story = {
  ...PHONE_VIEWPORT,
  render: () => <GrowingDialog />,
  play: async () => {
    const dialog = await screen.findByRole("dialog");
    const button = await screen.findByRole("button", { name: "Grow" });
    const before = button.getBoundingClientRect().top;
    const heightBefore = dialog.getBoundingClientRect().height;
    await userEvent.click(button);
    await expect(dialog.getBoundingClientRect().height).toBeGreaterThan(
      heightBefore,
    );
    await expect(button.getBoundingClientRect().top).toBe(before);
  },
};

/** A popup taller than the screen ends 1rem above its bottom and scrolls. */
async function expectCappedAndScrolling(popup: HTMLElement) {
  const { bottom, top } = popup.getBoundingClientRect();
  const viewportHeight = popup.ownerDocument.documentElement.clientHeight;
  await expect(top).toBeGreaterThanOrEqual(16);
  await expect(viewportHeight - bottom).toBeGreaterThanOrEqual(15);
  await expect(getComputedStyle(popup).overflowY).toBe("auto");
  await expect(popup.scrollHeight).toBeGreaterThan(popup.clientHeight);
}

export const TallDialogContentOnPhone: Story = {
  ...PHONE_VIEWPORT,
  render: () => (
    <DialogRoot open>
      <DialogContent>
        <DialogTitle>Tall dialog</DialogTitle>
        <div style={{ height: 2000 }} />
      </DialogContent>
    </DialogRoot>
  ),
  play: async () => {
    await expectCappedAndScrolling(await screen.findByRole("dialog"));
  },
};

export const TallDialogPopupOnPhone: Story = {
  ...PHONE_VIEWPORT,
  render: () => (
    <DialogRoot open>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>Tall dialog</DialogTitle>
          <div style={{ height: 2000 }} />
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  ),
  play: async () => {
    await expectCappedAndScrolling(await screen.findByRole("dialog"));
  },
};

export const TallAlertDialogPopupOnPhone: Story = {
  ...PHONE_VIEWPORT,
  render: () => (
    <AlertDialogRoot open>
      <AlertDialogPortal>
        <AlertDialogBackdrop />
        <AlertDialogPopup>
          <AlertDialogTitle>Tall alert dialog</AlertDialogTitle>
          <div style={{ height: 2000 }} />
        </AlertDialogPopup>
      </AlertDialogPortal>
    </AlertDialogRoot>
  ),
  play: async () => {
    await expectCappedAndScrolling(await screen.findByRole("alertdialog"));
  },
};
