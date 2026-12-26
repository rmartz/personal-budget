import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";

interface SwipeRevealRowDemoProps {
  initiallyOpen?: boolean;
}

/** A small table whose second row swipes, holding its own open state. */
function SwipeRevealRowDemo({
  initiallyOpen = false,
}: SwipeRevealRowDemoProps) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div className="max-w-sm overflow-hidden rounded-xl border bg-card">
      <table className="w-full text-sm">
        <tbody>
          <tr className="border-b">
            <td className="px-4 py-3">Groceries</td>
            <td className="px-4 py-3 text-right font-mono">$120.00</td>
          </tr>
          <SwipeRevealRow
            actions={[
              { label: "Edit", onSelect: () => undefined },
              {
                label: "Delete",
                onSelect: () => undefined,
                tone: "destructive",
              },
            ]}
            className="border-b last:border-b-0"
            open={open}
            revealOn="any"
            onOpenChange={setOpen}
          >
            <td className="px-4 py-3">Swipe this row left</td>
            <td className="px-4 py-3 text-right font-mono">$48.00</td>
          </SwipeRevealRow>
        </tbody>
      </table>
    </div>
  );
}

// Storybook's browser has a mouse, so these stories let any pointer swipe
// (`revealOn="any"`); the app's rows swipe on touch screens only.
const meta: Meta<typeof SwipeRevealRowDemo> = {
  component: SwipeRevealRowDemo,
  title: "Shared/SwipeRevealRow",
};

export default meta;
type Story = StoryObj<typeof SwipeRevealRowDemo>;

export const Closed: Story = {};

export const Open: Story = {
  args: { initiallyOpen: true },
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector<HTMLElement>("[data-swipe-row]");
    await expect(row?.style.getPropertyValue("--swipe-offset")).toBe("-160px");
  },
};
