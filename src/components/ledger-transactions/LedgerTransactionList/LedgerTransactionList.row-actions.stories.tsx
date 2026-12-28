import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import { Populated } from "@/components/ledger-transactions/LedgerTransactionList/LedgerTransactionList.stories";

/**
 * With a pointer that can hover, as in the Storybook test browser, each row's
 * edit and delete show only while it is hovered or holds keyboard focus, as in
 * the goals table. Touch screens swipe a row to its Edit and Delete instead,
 * the buttons kept for keyboards and screen readers. Storybook's
 * pointer events don't trigger CSS :hover, so hover itself isn't tested here.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Row Actions",
  args: {
    // Every transaction here has posted.
    postedThrough: "2099-12-31",
    ...Populated.args,
    onEditTransaction: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

/** The first transaction's actions panel and its edit button. */
function firstRowActions(canvasElement: HTMLElement) {
  const actions = canvasElement.querySelector<HTMLElement>(
    "[data-transaction-actions]",
  );
  const edit = actions?.querySelector<HTMLElement>(
    `[aria-label^="${LEDGER_TRANSACTION_LIST_COPY.editButtonLabel}"]`,
  );
  if (!actions || !edit) throw new Error("Expected a row's actions");
  return { actions, edit };
}

/** Until the row is hovered, its actions are hidden and take no width. */
export const HiddenUntilHover: Story = {
  play: async ({ canvasElement }) => {
    const { actions } = firstRowActions(canvasElement);
    await expect(getComputedStyle(actions).opacity).toBe("0");
    const cell = actions.closest("td");
    await expect(cell?.getBoundingClientRect().width).toBe(0);
  },
};

/** Keyboard focus inside the row shows its actions, so keyboards reach them. */
export const ShownOnKeyboardFocus: Story = {
  play: async ({ canvasElement }) => {
    const { actions, edit } = firstRowActions(canvasElement);
    edit.focus();
    await waitFor(async () => {
      await expect(getComputedStyle(actions).opacity).toBe("1");
    });
    edit.blur();
    await waitFor(async () => {
      await expect(getComputedStyle(actions).opacity).toBe("0");
    });
  },
};
