import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LedgerTransactionListView } from "@/components/ledger-transactions/LedgerTransactionList";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

function makeTransaction(
  id: string,
  date: string,
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id,
    ledgerId: "ledger-1",
    type: Expense,
    date,
    amount: 40,
    description: `Transaction ${id}`,
    createdAt: new Date("2026-11-01T12:00:00.000Z"),
    order: "V",
    ...overrides,
  };
}

/**
 * Every second transaction is very slightly darker (#1455). The month
 * headings, a cash cap change and the starting balance keep their own look and
 * don't count, and each month starts again on the plain shade.
 */
const meta: Meta<typeof LedgerTransactionListView> = {
  component: LedgerTransactionListView,
  title: "Ledgers/LedgerTransactionList/Row Shade",
  args: {
    postedThrough: "2099-12-31",
    ledgerName: "Household",
    isLoading: false,
    onAddExpense: () => undefined,
    onDeleteTransaction: () => undefined,
    onEditTransaction: () => undefined,
    cashCapChanges: [{ day: "2026-12-10", kind: "set", cashCap: 500 }],
    transactions: [
      makeTransaction("start", "2026-11-01", {
        amount: 900,
        description: "Starting balance",
        kind: "startingBalance",
        order: "M",
        type: Deposit,
      }),
      makeTransaction("nov-1", "2026-11-12"),
      makeTransaction("nov-2", "2026-11-20"),
      makeTransaction("nov-3", "2026-11-28"),
      makeTransaction("dec-1", "2026-12-05", { amount: 600, type: Deposit }),
      makeTransaction("dec-2", "2026-12-14"),
      makeTransaction("dec-3", "2026-12-20"),
    ],
  },
};

export default meta;
type Story = StoryObj<typeof LedgerTransactionListView>;

const backgroundOf = (element: Element) =>
  getComputedStyle(element).backgroundColor;

const transactionRows = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll("tr")].filter(
    (row) =>
      row.querySelector("[data-transaction-actions]") !== null &&
      !row.hasAttribute("data-starting-balance"),
  );

export const Alternating: Story = {
  play: async ({ canvasElement }) => {
    const shades = transactionRows(canvasElement).map(backgroundOf);
    const [plain, shaded] = shades;
    await expect(shaded).not.toBe(plain);
    // December's three, around the cash cap change, then November's three.
    await expect(shades).toEqual([plain, shaded, plain, plain, shaded, plain]);
  },
};

const panelMatches = (row: HTMLElement) => {
  const panel = row.querySelector("[data-transaction-actions]");
  return panel !== null && backgroundOf(panel) === backgroundOf(row);
};

/** The hover actions' panel is its row's colour on both shades. */
export const ActionsPanel: Story = {
  play: async ({ canvasElement }) => {
    const rows = transactionRows(canvasElement);
    await expect(rows.map(panelMatches)).not.toContain(false);
  },
};

/** The shade `hoverable-row` gives a row under the pointer, read from its rule. */
function hoverShade(rules: Iterable<CSSRule>, inHover = false): string {
  for (const rule of rules) {
    const isHover =
      inHover ||
      (rule instanceof CSSStyleRule &&
        /hoverable-row:hover|&:hover/.test(rule.selectorText));
    const own =
      isHover && "style" in rule
        ? rule.style.getPropertyValue("--row-hover")
        : "";
    const found =
      own !== ""
        ? own
        : "cssRules" in rule
          ? hoverShade(rule.cssRules as CSSRuleList, isHover)
          : "";
    if (found !== "") return found;
  }
  return "";
}

const pageHoverShade = () =>
  hoverShade([...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]));

/**
 * Every row hovered: one shade for all, which the actions' panel takes too. A
 * test can't hold the pointer over a row, so it sets what the hover rule does.
 */
export const ActionsPanelHovered: Story = {
  play: async ({ canvasElement }) => {
    const rows = transactionRows(canvasElement);
    const atRest = rows.map(backgroundOf);
    const shade = pageHoverShade();
    await expect(shade).not.toBe("");
    for (const row of rows) {
      await expect(row).toHaveClass("hoverable-row");
      row.style.setProperty("--row-hover", shade);
    }
    const hovered = new Set(rows.map(backgroundOf));
    await expect(hovered.size).toBe(1);
    await expect(atRest).not.toContain([...hovered][0]);
    await expect(rows.map(panelMatches)).not.toContain(false);
  },
};

const oklchOf = (row: Element) => {
  const [lightness = NaN, chroma = NaN, hue = NaN] = (
    backgroundOf(row).match(/[\d.]+/g) ?? []
  ).map(Number);
  return { lightness, chroma, hue };
};

const OWN_HUE = 95;
const OWN_COLOUR = `oklch(0.96 0.03 ${String(OWN_HUE)})`;

const colourRows = (rows: readonly HTMLElement[]) => {
  for (const row of rows) row.style.setProperty("--row-color", OWN_COLOUR);
};

/** Fails unless `darker` has the rows' own hue, darker and more colourful. */
async function expectDarkerShade(
  darker: Element | null | undefined,
  lighter: Element | null | undefined,
) {
  if (!darker || !lighter) throw new Error("Nothing to compare.");
  const [dark, light] = [oklchOf(darker), oklchOf(lighter)];
  await expect(dark.hue).toBeCloseTo(OWN_HUE, 1);
  await expect(dark.lightness).toBeLessThan(light.lightness);
  await expect(dark.chroma).toBeGreaterThan(light.chroma);
}

/**
 * Rows with a colour of their own (#1456): the alternate one is darker in the
 * same hue and at least as colourful, never greyer.
 */
export const OwnColour: Story = {
  play: async ({ canvasElement }) => {
    const rows = transactionRows(canvasElement);
    colourRows(rows);
    await expectDarkerShade(rows[1], rows[0]);
  },
};

/** The direction icon's strip is a darker shade of its row's colour too. */
export const OwnColourStrip: Story = {
  play: async ({ canvasElement }) => {
    const rows = transactionRows(canvasElement);
    colourRows(rows);
    for (const row of rows) {
      await expectDarkerShade(
        row.querySelector("[data-transaction-direction]"),
        row,
      );
    }
  },
};

/** So is a row under the pointer, next to another alternate row that is not. */
export const OwnColourHovered: Story = {
  play: async ({ canvasElement }) => {
    const rows = transactionRows(canvasElement);
    colourRows(rows);
    rows[1]?.style.setProperty("--row-hover", pageHoverShade());
    await expectDarkerShade(rows[1], rows[4]);
  },
};
