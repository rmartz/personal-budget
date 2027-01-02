import { act, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";

const ROW_HEIGHT = 40;

// The test DOM lays nothing out, so give each table row a place by its
// index in the table: dragging finds where a row lands from these. Anything
// else is a tall box holding every row, so nothing needs scrolling.
export function stubRowPlaces() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const row = this.closest("tr");
      const rows = [...(row?.closest("table")?.querySelectorAll("tr") ?? [])];
      const top = row === null ? 0 : rows.indexOf(row) * ROW_HEIGHT;
      const height = row === null ? 100 * ROW_HEIGHT : ROW_HEIGHT;
      return {
        bottom: top + height,
        height,
        left: 0,
        right: 600,
        top,
        width: 600,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    },
  );
}

const shared = {
  closedPeriods: [],
  fundedAmount: 0,
  ledgerId: "ledger-1",
  owedAmount: 0,
  purchases: [],
  targetAmount: 500,
};

export function makeGoal(
  id: string,
  name: string,
  priority: number,
): FundedGoal {
  return { ...shared, id, name, priority };
}

export function makeBudget(
  id: string,
  name: string,
  priority: number,
): FundedBudget {
  return { ...shared, id, monthlyAmount: 50, name, priority, refills: true };
}

export function handle(name: string) {
  return screen.getByRole("button", {
    name: SAVINGS_GOAL_LIST_COPY.dragHandleLabel({ name }),
  });
}

/** Lets the drag measure the rows and render the step. */
export async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

/** Picks a row up by its handle, moves it `steps` rows, and drops it. */
export async function dragWithKeys(name: string, steps: number) {
  const button = handle(name);
  button.focus();
  fireEvent.keyDown(button, { code: "Space", key: " " });
  await settle();
  for (let step = 0; step < Math.abs(steps); step++) {
    fireEvent.keyDown(document.activeElement ?? document.body, {
      code: steps > 0 ? "ArrowDown" : "ArrowUp",
    });
    await settle();
  }
  fireEvent.keyDown(document.activeElement ?? document.body, {
    code: "Space",
    key: " ",
  });
  await settle();
}
