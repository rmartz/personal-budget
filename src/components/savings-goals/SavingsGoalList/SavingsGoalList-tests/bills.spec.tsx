import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BILL_LIST_ITEM_COPY } from "@/components/bills/BillListItem";
import { renderWideLayout } from "@/components/savings-goals/goals-table-tests/render-wide-layout";
import { SavingsGoalListView } from "@/components/savings-goals/SavingsGoalList";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

const shared = {
  closedPeriods: [],
  fundedAmount: 100,
  ledgerId: "ledger-1",
  owedAmount: 0,
  purchases: [],
  refills: true as const,
};

const phone: FundedBudget = {
  ...shared,
  bill: { nextDueOn: "2027-01-15" },
  cadence: { anchorOn: "2027-01-15", every: 1, unit: "month" },
  id: "phone",
  name: "Phone",
  periodAmount: 60,
  priority: 1,
};

const food: FundedBudget = {
  ...shared,
  id: "food",
  monthlyAmount: 60,
  name: "Eating Out",
  priority: 2,
};

function renderList(lists: "bills" | "budgets-goals") {
  renderWideLayout(
    <SavingsGoalListView
      goals={[]}
      lists={lists}
      budgets={{
        bills: {
          accounts: [],
          cards: [],
          facts: new Map([
            [
              "phone",
              {
                collectingAmount: 100,
                editedUpcomingCount: 0,
                heldAmount: 100,
                heldBeforeAmount: 100,
                nextPayment: {
                  amount: 60,
                  dueOn: "2027-01-15",
                  estimated: false,
                },
                overdraws: false,
                paidThisMonthAmount: 0,
                projectedFromAmount: 100,
              },
            ],
          ]),
          hintMonth: "2027-01",
          onEdit: vi.fn(),
        },
        items: [phone, food],
        onEdit: vi.fn(),
        spent: {},
        spentThisMonth: {},
      }}
      onDelete={vi.fn()}
      onEdit={vi.fn()}
      onReorder={vi.fn()}
    />,
  );
}

function rowOf(name: string) {
  return screen.queryByText(name)?.closest("tr") ?? undefined;
}

describe("SavingsGoalListView — Bills apart from the budgets (#1346)", () => {
  it("shows a Bill as a Bill's row", () => {
    renderList("bills");
    expect(rowOf("Phone")?.textContent).toContain(
      BILL_LIST_ITEM_COPY.screenReaderPrefix,
    );
  });

  it("lists no other budget with the Bills", () => {
    renderList("bills");
    expect(rowOf("Eating Out")).toBeUndefined();
  });

  it("shows a budget with no Bill facts as a budget's row", () => {
    renderList("budgets-goals");
    expect(rowOf("Eating Out")?.textContent).not.toContain(
      BILL_LIST_ITEM_COPY.screenReaderPrefix,
    );
  });

  it("lists no Bill with the budgets", () => {
    renderList("budgets-goals");
    expect(rowOf("Phone")).toBeUndefined();
  });
});
