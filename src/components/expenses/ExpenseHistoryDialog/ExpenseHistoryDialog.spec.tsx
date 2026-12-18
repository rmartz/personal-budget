import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EXPENSE_HISTORY_DIALOG_COPY as COPY } from "@/components/expenses/ExpenseHistoryDialog/ExpenseHistoryDialog.copy";
import type { ExpenseHistoryDialogViewProps } from "@/components/expenses/ExpenseHistoryDialog/ExpenseHistoryDialogView";
import { ExpenseHistoryDialogView } from "@/components/expenses/ExpenseHistoryDialog/ExpenseHistoryDialogView";
import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";
import type { ExpenseHistoryMonth } from "@/lib/reconciliation/expense-history";

afterEach(cleanup);

const electric = {
  id: "electric",
  name: "Electric Bill",
  type: ReconciliationExpenseType.StatementBalance,
  typicalAmount: 120,
};

function renderView(overrides: Partial<ExpenseHistoryDialogViewProps> = {}) {
  render(
    <ExpenseHistoryDialogView
      expense={electric}
      hasError={false}
      history={undefined}
      onClose={vi.fn()}
      {...overrides}
    />,
  );
}

function renderMonths(...months: ExpenseHistoryMonth[]) {
  renderView({ history: { average: 131.5, months } });
}

const november = { amount: 1234.5, estimated: false, month: "2026-11" };
const october = { estimated: false, month: "2026-10" };

function rowTexts() {
  return screen.getAllByRole("listitem").map((row) => row.textContent);
}

describe("ExpenseHistoryDialogView — months", () => {
  it("shows each month with its amount", () => {
    renderMonths(november);
    expect(rowTexts()).toEqual(["November 2026$1,234.50"]);
  });

  it("shows a dash for a month with no amount", () => {
    renderMonths(november, october);
    expect(rowTexts()[1]).toBe(
      `October 2026${COPY.noAmount}${COPY.noAmountLabel}`,
    );
  });

  it.each([
    ["marks an estimated", true, 1],
    ["doesn't mark an entered", false, 0],
  ])("%s amount", (_name, estimated, count) => {
    renderMonths({ ...november, estimated });
    expect(
      screen.queryAllByRole("button", {
        name: `${COPY.estimatedMarker} ${COPY.estimatedHint}`,
      }),
    ).toHaveLength(count);
  });

  it("shows the name a month had", () => {
    renderMonths({ ...november, recordedName: "Power" });
    expect(screen.getByRole("listitem").textContent).toContain(
      COPY.recordedAs("Power"),
    );
  });
});

describe("ExpenseHistoryDialogView — average", () => {
  it.each([
    ["plainly", false, COPY.average],
    ["as leaving out estimates", true, COPY.averageWithoutEstimates],
  ])("labels it %s", (_name, estimated, label) => {
    renderMonths(november, { ...november, estimated, month: "2026-10" });
    expect(screen.getByText(label).parentElement?.textContent).toBe(
      `${label}$131.50`,
    );
  });

  it("is left out when there is none", () => {
    renderView({ history: { months: [{ ...november, estimated: true }] } });
    expect(screen.queryByText(COPY.averageWithoutEstimates)).toBeNull();
  });
});

describe("ExpenseHistoryDialogView — states", () => {
  it("is closed without an expense", () => {
    renderView({ expense: undefined });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is titled with the expense's name", () => {
    renderView();
    expect(
      screen.getByRole("dialog", { name: COPY.title("Electric Bill") }),
    ).toBeDefined();
  });

  it("says it is loading until the history loads", () => {
    renderView();
    expect(screen.getByText(COPY.loading)).toBeDefined();
  });

  it("shows an error when the load failed", () => {
    renderView({ hasError: true });
    expect(screen.getByRole("alert").textContent).toBe(COPY.loadError);
  });

  it("says so when no month has an amount", () => {
    renderView({ history: { months: [october] } });
    expect(screen.getByText(COPY.empty)).toBeDefined();
  });

  it("says why an expense charged to a card has no history", () => {
    renderView({
      expense: {
        ...electric,
        cardId: "rewards",
        type: ReconciliationExpenseType.NotSetAside,
      },
      history: { months: [october] },
    });
    expect(screen.getByText(COPY.chargedToCard)).toBeDefined();
  });

  it("closes from the Close button", () => {
    const onClose = vi.fn();
    renderView({ onClose });
    fireEvent.click(screen.getByRole("button", { name: COPY.closeButton }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
