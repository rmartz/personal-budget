import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEDGER_DETAIL_COPY } from "@/components/ledger-detail/copy";
import { LedgerDetailView } from "@/components/ledger-detail/LedgerDetailView";
import {
  baseProps,
  makeSimpleLedger,
  makeTransaction,
} from "@/components/ledger-detail/LedgerDetailView-tests/fixtures";
import { EDIT_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";

afterEach(cleanup);

/**
 * Names of the page header's deposit and expense buttons that are on screen.
 * The transaction list repeats the name in a second h1, with buttons of the
 * same names, so this looks only inside the first h1's header.
 */
const headerActions = () => {
  const header = screen.getAllByRole("heading", { level: 1 })[0]?.parentElement
    ?.parentElement;
  // Fail loudly if the layout changes, rather than finding no buttons.
  if (header === null || header === undefined)
    throw new Error("The page header was not found");
  return [
    LEDGER_DETAIL_COPY.addDepositButton,
    LEDGER_DETAIL_COPY.addExpenseButton,
  ].filter((name) => within(header).queryByRole("button", { name }) !== null);
};

/** The header's primary (filled) button, by name. */
const primaryHeaderAction = () => {
  const header = screen.getAllByRole("heading", { level: 1 })[0]?.parentElement
    ?.parentElement;
  if (header === null || header === undefined)
    throw new Error("The page header was not found");
  return within(header)
    .getAllByRole("button")
    .filter((button) => button.className.includes("bg-primary"))
    .map((button) => button.textContent);
};

const bothActions = [
  LEDGER_DETAIL_COPY.addDepositButton,
  LEDGER_DETAIL_COPY.addExpenseButton,
];

describe("LedgerDetailView — header actions", () => {
  it("shows the page description", () => {
    render(<LedgerDetailView {...baseProps} ledger={makeSimpleLedger()} />);
    expect(screen.getByText(LEDGER_DETAIL_COPY.tagline)).toBeDefined();
  });

  it("leave deposit and expense to the next steps while those show", () => {
    render(<LedgerDetailView {...baseProps} ledger={makeSimpleLedger()} />);
    expect(headerActions()).toEqual([]);
  });

  it("keep the edit button while the next steps show", () => {
    render(<LedgerDetailView {...baseProps} ledger={makeSimpleLedger()} />);
    expect(
      screen.getByRole("button", {
        name: EDIT_LEDGER_DIALOG_COPY.editAriaLabel({ name: "Test Ledger" }),
      }),
    ).toBeDefined();
  });

  it("offer deposit and expense once the ledger has a transaction", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        transactions={[makeTransaction()]}
      />,
    );
    expect(headerActions()).toEqual(bothActions);
  });

  it("leave deposit and expense to the next steps for an empty ledger with a cash cap", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger({ cashCap: 500 })}
      />,
    );
    expect(headerActions()).toEqual([]);
  });

  it.each(["loading", "error"] as const)(
    "offer deposit and expense when transactions are in the %s state",
    (transactionsState) => {
      render(
        <LedgerDetailView
          {...baseProps}
          ledger={makeSimpleLedger()}
          transactionsState={transactionsState}
        />,
      );
      expect(headerActions()).toEqual(bothActions);
    },
  );

  it("offer the move between cash and investments when given one", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        transactions={[makeTransaction()]}
        onMoveMoney={() => undefined}
      />,
    );
    expect(
      screen.getByRole("button", { name: LEDGER_DETAIL_COPY.moveMoneyButton }),
    ).toBeDefined();
  });

  it("makes Add expense the primary action, as Transaction History does", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        transactions={[makeTransaction()]}
      />,
    );
    expect(primaryHeaderAction()).toEqual([
      LEDGER_DETAIL_COPY.addExpenseButton,
    ]);
  });

  it("keeps Add deposit and Add expense together, so they wrap as a pair", () => {
    render(
      <LedgerDetailView
        {...baseProps}
        ledger={makeSimpleLedger()}
        transactions={[makeTransaction()]}
      />,
    );
    const group = screen.getByTestId("ledger-header-add-actions");
    expect(
      within(group)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(bothActions);
  });
});
