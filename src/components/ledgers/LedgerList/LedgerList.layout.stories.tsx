import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { PageContainer } from "@/components/app-shell/PageContainer";
import { LEDGER_LIST_ITEM_COPY } from "@/components/ledgers/copy";
import { LedgerList } from "@/components/ledgers/LedgerList";
import { WithActivity } from "@/components/ledgers/LedgerList/LedgerList.stories";

/**
 * The Ledgers list at phone, tablet and desktop widths, inside the same
 * container as the Ledgers page (`src/app/(app)/ledgers/page.tsx`).
 */
const meta: Meta<typeof LedgerList> = {
  title: "Ledgers/LedgerList/Layout",
  component: LedgerList,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <PageContainer>
        <Story />
      </PageContainer>
    ),
  ],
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

function getTableScroller(canvasElement: HTMLElement) {
  const table = canvasElement.querySelector("table");
  const scroller = table?.parentElement;
  const lastAction = table?.querySelector("tbody tr td:last-child");
  if (!scroller || !lastAction) {
    throw new Error("Expected a ledgers table with an actions column");
  }
  return { scroller, lastAction };
}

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

    const { scroller, lastAction } = getTableScroller(canvasElement);
    // Otherwise there is nothing to scroll, and the rest proves nothing.
    await expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    // A card that hides its overflow can be scrolled from script but not by the user.
    await expect(getComputedStyle(scroller).overflowX).toBe("auto");
    scroller.scrollLeft = scroller.scrollWidth;
    await expect(lastAction.getBoundingClientRect().right).toBeLessThanOrEqual(
      scroller.getBoundingClientRect().right + 1,
    );
  },
};

/** From 1024px the page is wide enough for the whole table (#739). */
export const SmallDesktop: Story = {
  globals: { viewport: { value: "desktop1024" } },
  parameters: {
    viewport: {
      options: {
        desktop1024: {
          name: "Small desktop (1024px)",
          styles: { height: "768px", width: "1024px" },
          type: "desktop",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const { scroller } = getTableScroller(canvasElement);
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(
      scroller.clientWidth,
    );
  },
};

/**
 * At phone width the list shows each ledger's actions menu, which holds Edit
 * and Delete, without hover, which touch screens don't have (#1090), and a
 * chevron (#1207). The page doesn't scroll sideways.
 */
export const Phone: Story = {
  args: {
    ledgers: [
      ...(WithActivity.args?.ledgers ?? []),
      {
        id: "ledger-long-name",
        name: "Extraordinarily-long-household-renovation-savings-ledger",
        cashCap: undefined,
        cashBalance: 12345.67,
        investmentBalance: 0,
        goalsCount: 3,
      },
    ],
  },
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
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);

    const canvas = within(canvasElement);
    const menus = canvas.getAllByRole("button", {
      name: LEDGER_LIST_ITEM_COPY.overflowMenuLabel,
    });
    // Only the phone list is shown, one menu per ledger.
    const visibleMenus = menus.filter((menu) => menu.checkVisibility());
    await expect(visibleMenus.length).toBe(
      (WithActivity.args?.ledgers?.length ?? 0) + 1,
    );
    for (const menu of visibleMenus) {
      const { right } = menu.getBoundingClientRect();
      await expect(right).toBeLessThanOrEqual(page.clientWidth);
    }
  },
};
