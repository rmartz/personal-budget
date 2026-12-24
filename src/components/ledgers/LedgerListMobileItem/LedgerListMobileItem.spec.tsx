import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_LEDGER_DIALOG_COPY,
  LEDGER_LIST_ITEM_COPY,
  LEDGER_LIST_MOBILE_ITEM_COPY,
  OVERSPENT_LABEL_COPY,
} from "@/components/ledgers/copy";
import { LedgerListMobileItem } from "@/components/ledgers/LedgerListMobileItem";
import { currencyFormatter } from "@/lib/formatters";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

function makeLedger(overrides: Partial<Ledger> = {}): Ledger {
  return {
    id: "ledger-1",
    name: "Dining Out",
    cashCap: 300,
    cashBalance: 120,
    investmentBalance: 0,
    goalsCount: 0,
    ...overrides,
  };
}

function renderItem(ledger: Ledger, onDelete = vi.fn()) {
  return render(
    <ul>
      <LedgerListMobileItem
        ledger={ledger}
        onEdit={vi.fn().mockResolvedValue(undefined)}
        onDelete={onDelete}
        onSwipeOpenChange={vi.fn()}
      />
    </ul>,
  );
}

function clickSwipeAction(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("LedgerListMobileItem", () => {
  it("shows a negative invested balance in red", () => {
    renderItem(makeLedger({ investmentBalance: -400 }));
    const invested = screen.getByText(
      LEDGER_LIST_MOBILE_ITEM_COPY.invested(
        currencyFormatter.format(-400),
      ).trim(),
    );
    expect(invested.className).toContain("text-destructive");
  });

  it("links to the ledger's page with one link for the whole item", () => {
    renderItem(makeLedger({ id: "ledger-7" }));
    expect(
      screen.getAllByRole("link").map((l) => l.getAttribute("href")),
    ).toEqual(["/ledgers/ledger-7"]);
  });

  it("shows the ledger's cash", () => {
    renderItem(makeLedger());
    expect(
      screen.getByText(LEDGER_LIST_MOBILE_ITEM_COPY.cash("$120.00")),
    ).toBeDefined();
  });

  it("labels an overspent ledger in words", () => {
    renderItem(makeLedger({ cashBalance: -42.5 }));
    expect(screen.getByText(OVERSPENT_LABEL_COPY.label)).toBeDefined();
  });

  it("shows an overspent total with its sign", () => {
    renderItem(makeLedger({ cashBalance: -42.5 }));
    expect(screen.getByText("-$42.50")).toBeDefined();
  });

  it("does not label a ledger that is not overspent", () => {
    renderItem(makeLedger());
    expect(screen.queryByText(OVERSPENT_LABEL_COPY.label)).toBeNull();
  });

  it("shows a chevron, so the item reads as opening the ledger (#1207)", () => {
    const { container } = renderItem(makeLedger());
    expect(container.querySelector("[data-row-chevron]")).not.toBeNull();
  });

  it("hides the actions menu on touch screens, which swipe instead", () => {
    renderItem(makeLedger());
    expect(
      screen.getByRole("button", {
        name: LEDGER_LIST_ITEM_COPY.overflowMenuLabel,
      }).className,
    ).toContain("pointer-coarse:hidden");
  });

  it("opens Edit Ledger from the swipe's Edit", async () => {
    renderItem(makeLedger());
    clickSwipeAction(
      LEDGER_LIST_MOBILE_ITEM_COPY.swipeEditAriaLabel({ name: "Dining Out" }),
    );
    expect(
      await screen.findByRole("dialog", {
        name: EDIT_LEDGER_DIALOG_COPY.dialogTitle,
      }),
    ).toBeDefined();
  });

  it("asks before deleting from the swipe's Delete", () => {
    renderItem(makeLedger());
    clickSwipeAction(
      LEDGER_LIST_MOBILE_ITEM_COPY.swipeDeleteAriaLabel({ name: "Dining Out" }),
    );
    expect(
      screen.getByText(LEDGER_LIST_ITEM_COPY.deleteConfirmTitle),
    ).toBeDefined();
  });

  it("deletes the ledger once the swipe's Delete is confirmed", () => {
    const onDelete = vi.fn();
    renderItem(makeLedger({ id: "ledger-9" }), onDelete);
    clickSwipeAction(
      LEDGER_LIST_MOBILE_ITEM_COPY.swipeDeleteAriaLabel({ name: "Dining Out" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_LIST_ITEM_COPY.deleteConfirmButton,
      }),
    );
    expect(onDelete).toHaveBeenCalledWith("ledger-9");
  });
});
