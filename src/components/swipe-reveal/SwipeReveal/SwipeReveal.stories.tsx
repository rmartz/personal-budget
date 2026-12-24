import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import {
  SwipeReveal,
  type SwipeRevealProps,
} from "@/components/swipe-reveal/SwipeReveal";

interface SwipeRevealDemoProps {
  initiallyOpen?: boolean;
  revealOn?: SwipeRevealProps["revealOn"];
}

/** A row with two actions, holding its own open state. */
function SwipeRevealDemo({
  initiallyOpen = false,
  revealOn = "any",
}: SwipeRevealDemoProps) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div className="max-w-sm overflow-hidden rounded-xl border">
      <SwipeReveal
        actions={
          <>
            <button type="button" className="w-20 bg-muted text-sm">
              Edit
            </button>
            <button
              type="button"
              className="w-20 bg-destructive text-sm text-white"
            >
              Delete
            </button>
          </>
        }
        open={open}
        revealOn={revealOn}
        onOpenChange={setOpen}
      >
        <div className="px-4 py-4 font-medium">Swipe this row left</div>
      </SwipeReveal>
    </div>
  );
}

// Storybook's browser has a mouse, so these stories let any pointer swipe
// (`revealOn="any"`); the app's rows swipe on touch screens only.
const meta: Meta<typeof SwipeRevealDemo> = {
  component: SwipeRevealDemo,
  title: "SwipeReveal/SwipeReveal",
};

export default meta;
type Story = StoryObj<typeof SwipeRevealDemo>;

function rowTransform(canvasElement: HTMLElement) {
  return (
    canvasElement.querySelector<HTMLElement>("[data-swipe-content]")?.style
      .transform ?? ""
  );
}

export const Closed: Story = {};

export const Open: Story = {
  args: { initiallyOpen: true },
  play: async ({ canvasElement }) => {
    await expect(rowTransform(canvasElement)).toBe("translateX(-160px)");
  },
};

/** A left drag past half the actions leaves the row open. */
export const SwipedOpen: Story = {
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByText("Swipe this row left");
    const { left, top, width, height } = row.getBoundingClientRect();
    const y = top + height / 2;
    await userEvent.pointer([
      {
        keys: "[MouseLeft>]",
        target: row,
        coords: { x: left + width - 20, y },
      },
      { target: row, coords: { x: left + width - 60, y } },
      { target: row, coords: { x: left + width - 140, y } },
      { keys: "[/MouseLeft]", target: row },
    ]);
    await expect(rowTransform(canvasElement)).toBe("translateX(-160px)");
  },
};

/** Tabbing to an action opens the row, so the keyboard needs no swipe. */
export const KeyboardFocus: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole("button", { name: "Edit" }),
    ).toHaveFocus();
    await expect(rowTransform(canvasElement)).toBe("translateX(-160px)");
  },
};

/** With a mouse, touch-only actions stay hidden and out of the tab order. */
export const TouchOnlyWithMouse: Story = {
  args: { revealOn: "touch" },
  play: async ({ canvasElement }) => {
    const actions = canvasElement.querySelector("[data-swipe-actions]");
    await expect(actions?.checkVisibility()).toBe(false);
  },
};
