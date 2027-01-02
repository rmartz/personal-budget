import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import type { LedgerTab } from "@/components/ledger-detail/ledger-tab";
import { LedgerGoalsSummary } from "@/components/ledger-detail/LedgerGoalsSummary";
import { MONTHLY_TARGET_LINE_COPY } from "@/components/ledger-detail/MonthlyTargetLine/MonthlyTargetLine.copy";
import {
  SAVINGS_GOAL_LIST_COPY,
  type SavingsGoalListBills,
} from "@/components/savings-goals";
import { buttonVariants } from "@/components/ui/button";
import { makeBillEntry } from "@/lib/bills/bill-tests/entry-fixtures";
import type { MonthlyTargets } from "@/lib/budgets/monthly-targets";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";

afterEach(cleanup);

function makeSavingsGoal(overrides: Partial<FundedGoal> = {}): FundedGoal {
  return {
    id: "goal-1",
    ledgerId: "rainy-day",
    name: "Goal",
    targetAmount: 1000,
    fundedAmount: 100,
    owedAmount: 0,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

function makeGoals(count: number) {
  // Listed out of order, so the summary has to sort them.
  return Array.from({ length: count }, (_, index) =>
    makeSavingsGoal({
      id: `goal-${String(count - index)}`,
      name: `Goal ${String(count - index)}`,
      priority: count - index,
    }),
  );
}

function renderSummary(
  openGoals: FundedGoal[],
  state: {
    budgets?: FundedBudget[];
    monthlyTargets?: MonthlyTargets;
    facts?: SavingsGoalListBills["facts"];
    hideList?: boolean;
    isLoading?: boolean;
    onAddBill?: () => void;
    onAddBudget?: () => void;
    onTabChange?: (tab: LedgerTab) => void;
    tab?: LedgerTab;
  } = {},
) {
  const {
    budgets,
    monthlyTargets,
    facts = new Map(),
    onAddBudget = vi.fn(),
    ...rest
  } = state;
  const element = (goals: FundedGoal[]) => (
    <LedgerGoalsSummary
      {...rest}
      openGoals={goals}
      budgets={
        budgets === undefined
          ? undefined
          : {
              bills: {
                accounts: [],
                cards: [],
                facts,
                hintMonth: "2027-01",
                onEdit: vi.fn(),
              },
              monthlyTargets,
              items: budgets,
              spent: {},
              spentThisMonth: {},
              onEdit: vi.fn(),
            }
      }
      onAddBudget={onAddBudget}
      onAddGoal={vi.fn()}
      onDeleteGoal={vi.fn()}
      onEditGoal={vi.fn().mockResolvedValue(undefined)}
      onReorderGoal={vi.fn().mockResolvedValue(undefined)}
    />
  );
  const { rerender } = render(element(openGoals));
  return {
    showGoals: (goals: FundedGoal[]) => {
      rerender(element(goals));
    },
  };
}

function shownGoalNames() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector("td:nth-child(3) a")?.textContent);
}

describe("LedgerGoalsSummary — monthly targets (#1354)", () => {
  const target = (amount: number) => ({
    nextMonth: { amount, month: "2027-02" },
    thisMonth: { amount, month: "2027-01" },
  });
  const { bill } = makeBillEntry();

  it.each([
    ["bills", "$700.00", "$300.00"],
    ["budgets", "$300.00", "$700.00"],
  ] as const)("shows the %s tab its own total only", (tab, shown, hidden) => {
    renderSummary([], {
      budgets: [bill],
      monthlyTargets: { bills: target(700), budgets: target(300) },
      tab,
    });
    const panel = screen.getByRole("tabpanel");
    expect(panel.textContent).toContain(shown);
    expect(panel.textContent).not.toContain(hidden);
  });

  it("leaves the line out of a tab with nothing to total", () => {
    renderSummary([], {
      budgets: [bill],
      monthlyTargets: { bills: target(700), budgets: undefined },
      tab: "budgets",
    });
    const { textContent } = screen.getByRole("tabpanel");
    expect(textContent).not.toContain("$700.00");
    expect(textContent).not.toContain(MONTHLY_TARGET_LINE_COPY.budgets.label);
  });
});

describe("LedgerGoalsSummary — Add bill (#1291)", () => {
  it("offers Add bill when it is given", () => {
    renderSummary([], { onAddBill: vi.fn() });
    expect(
      screen.getByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addBillButton,
      }),
    ).toBeDefined();
  });

  it("offers no Add bill without it", () => {
    renderSummary([]);
    expect(
      screen.queryByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addBillButton,
      }),
    ).toBeNull();
  });
});

const food: FundedBudget = {
  ...makeSavingsGoal({ id: "food", name: "Food", priority: 1 }),
  refills: true,
};
const rent: FundedBudget = {
  ...food,
  bill: { nextDueOn: "2027-01-15" },
  id: "rent",
  name: "Rent",
  priority: 2,
};
const tab = (name: string | ((name: string) => boolean)) =>
  screen.getByRole("tab", { name });
const budgetsTab = (count: number) =>
  tab(LEDGER_GOALS_SUMMARY_COPY.budgetsTab({ count }));
const goalsTab = (count: number) =>
  tab(LEDGER_GOALS_SUMMARY_COPY.goalsTab({ count }));
const billsTab = (count: number) =>
  tab(LEDGER_GOALS_SUMMARY_COPY.billsTab({ count }));
const isSelected = (element: HTMLElement) =>
  element.getAttribute("aria-selected");

describe("LedgerGoalsSummary — tabs (#1346)", () => {
  it("lists Bills, Budgets and Goals in turn, with how many each has", () => {
    renderSummary(makeGoals(2), { budgets: [food, rent] });
    expect(screen.getAllByRole("tab")).toEqual([
      billsTab(1),
      budgetsTab(1),
      goalsTab(2),
    ]);
  });

  it("opens on Budgets, without the Bills or Goals", () => {
    renderSummary(makeGoals(1), { budgets: [food, rent] });
    expect(screen.queryByText("Food")).not.toBeNull();
    expect(screen.queryByText("Rent")).toBeNull();
    expect(screen.queryByText("Goal 1")).toBeNull();
  });

  it("shows the Goals on their tab, alone", async () => {
    renderSummary(makeGoals(1), { budgets: [food, rent] });
    fireEvent.click(goalsTab(1));
    expect(screen.queryByText("Goal 1")).not.toBeNull();
    await waitFor(() => {
      expect(screen.queryByText("Food")).toBeNull();
    });
  });

  it("shows the Bills on their tab, alone", async () => {
    renderSummary([], { budgets: [food, rent] });
    fireEvent.click(billsTab(1));
    expect(screen.queryByText("Rent")).not.toBeNull();
    // The panel left behind goes a frame later.
    await waitFor(() => {
      expect(screen.queryByText("Food")).toBeNull();
    });
  });

  it("opens on Bills when they are all the Ledger has", () => {
    renderSummary([], { budgets: [rent] });
    expect(isSelected(billsTab(1))).toBe("true");
  });

  it("still opens the tab the URL names", () => {
    renderSummary([], {
      budgets: [rent],
      onTabChange: vi.fn(),
      tab: "budgets",
    });
    expect(isSelected(budgetsTab(0))).toBe("true");
  });

  it("stays on its tab when its last goal goes", () => {
    const { showGoals } = renderSummary(makeGoals(1), { budgets: [rent] });
    showGoals([]);
    expect(isSelected(goalsTab(0))).toBe("true");
  });

  it("names the picked tab to the page", () => {
    const onTabChange = vi.fn();
    renderSummary([], { budgets: [food, rent], onTabChange });
    fireEvent.click(billsTab(1));
    expect(onTabChange).toHaveBeenCalledExactlyOnceWith("bills");
  });

  it("keeps the goals to three beside Bills alone", () => {
    renderSummary(makeGoals(4), { budgets: [rent] });
    expect(shownGoalNames()).toHaveLength(3);
  });

  it("says when there are no Bills yet", () => {
    renderSummary(makeGoals(1));
    fireEvent.click(billsTab(0));
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_COPY.emptyBillsMessage),
    ).toBeDefined();
  });

  it.each([
    [true, "warns on the Bills tab of a payment that overdraws the Ledger"],
    [false, "marks nothing while the Ledger covers its Bills"],
  ])("overdraws %s: %s", (overdraws) => {
    renderSummary([], {
      budgets: [food, rent],
      facts: new Map([["rent", makeBillEntry({ facts: { overdraws } }).facts]]),
    });
    const billsTabNamed = tab((name) =>
      name.startsWith(LEDGER_GOALS_SUMMARY_COPY.billsTab({ count: 1 })),
    );
    expect(
      billsTabNamed.textContent.includes(
        LEDGER_GOALS_SUMMARY_COPY.billsTabWarning({ count: 1 }),
      ),
    ).toBe(overdraws);
  });
});

describe("LedgerGoalsSummary", () => {
  it("shows the top three goals by priority", () => {
    renderSummary(makeGoals(5));
    expect(shownGoalNames()).toEqual(["Goal 1", "Goal 2", "Goal 3"]);
  });

  it("links to the ledger's goals on the Goals page when there are more", () => {
    renderSummary(makeGoals(4));
    expect(
      screen
        .getByRole("link", { name: LEDGER_GOALS_SUMMARY_COPY.seeAllLink(4) })
        .getAttribute("href"),
    ).toBe("/goals?ledger=rainy-day");
  });

  it("has no link when exactly three goals show", () => {
    renderSummary(makeGoals(3));
    expect(
      screen.queryByRole("link", {
        name: LEDGER_GOALS_SUMMARY_COPY.seeAllLink(3),
      }),
    ).toBeNull();
  });

  it("keeps the empty state when the ledger has no open goals", () => {
    renderSummary([], { tab: "goals" });
    expect(
      screen.getByText(SAVINGS_GOAL_LIST_COPY.emptyGoalsMessage),
    ).toBeDefined();
  });

  it("shows no goals while they load", () => {
    renderSummary(makeGoals(2), { isLoading: true });
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("leaves the list out when asked", () => {
    renderSummary(makeGoals(2), { hideList: true });
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("names its section by its heading", () => {
    renderSummary([]);
    expect(
      screen.getByRole("region", { name: LEDGER_GOALS_SUMMARY_COPY.title }),
    ).toBeDefined();
  });

  it("adds a budget from its button", () => {
    const onAddBudget = vi.fn();
    renderSummary([], { onAddBudget });
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addBudgetButton,
      }),
    );
    expect(onAddBudget).toHaveBeenCalledOnce();
  });

  // The same as the page header's Add deposit: default size and variant (#1072).
  it("shows Add goal as a default-size primary button", () => {
    renderSummary([]);
    expect(
      screen.getByRole("button", {
        name: LEDGER_GOALS_SUMMARY_COPY.addGoalButton,
      }).className,
    ).toBe(buttonVariants());
  });

  it("lists every goal while the ledger has budgets", () => {
    const goals = [1, 2, 3, 4].map((priority) =>
      makeSavingsGoal({ id: `g${String(priority)}`, priority }),
    );
    const budget = {
      ...makeSavingsGoal({ id: "food", priority: 5 }),
      refills: true as const,
    };
    renderSummary(goals, { budgets: [budget], tab: "goals" });
    expect(shownGoalNames()).toHaveLength(4);
  });
});
