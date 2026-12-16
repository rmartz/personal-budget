import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LedgerList } from "@/components/ledgers/LedgerList";
import { WithActivity } from "@/components/ledgers/LedgerList.stories";

/** The desktop Ledgers table at a tablet width, narrower than the table. */
const meta: Meta<typeof LedgerList> = {
  title: "Ledgers/LedgerList/Layout",
  component: LedgerList,
  parameters: { layout: "fullscreen" },
  args: {
    ...WithActivity.args,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onNewLedger: () => {},
    onEditLedger: () => Promise.resolve(),
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    onDeleteLedger: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof LedgerList>;

/**
 * At 820px the table is wider than its card. It scrolls inside the card, so
 * scrolled to the end, the row actions are inside the card and the page itself
 * doesn't scroll sideways (#739).
 */
export const Tablet: Story = {
  globals: { viewport: { value: "tablet820" } },
  parameters: {
    viewport: {
      options: {
        tablet820: {
          name: "Tablet (820px)",
          styles: { height: "1180px", width: "820px" },
          type: "tablet",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);

    const table = canvasElement.querySelector("table");
    const scroller = table?.parentElement;
    const lastAction = table?.querySelector("tbody tr td:last-child");
    if (!scroller || !lastAction) {
      throw new Error("Expected a ledgers table with an actions column");
    }
    // A card that hides its overflow can be scrolled from script but not by the user.
    await expect(getComputedStyle(scroller).overflowX).toBe("auto");
    scroller.scrollLeft = scroller.scrollWidth;
    await expect(lastAction.getBoundingClientRect().right).toBeLessThanOrEqual(
      scroller.getBoundingClientRect().right + 1,
    );
  },
};
