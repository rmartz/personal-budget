import {
  makeDeposit,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

export const DAY = "2026-03-10";
export const at = (time: string) => new Date(`${DAY}T${time}:00.000Z`);

/** A budget created on `DAY`, asking to open with `openingAmount`. */
export function makeBudget(
  openingAmount: number,
  overrides: Parameters<typeof makeGoal>[0] = {},
) {
  return makeGoal({
    id: "fuel",
    priority: 2,
    targetAmount: 300,
    monthlyAmount: 60,
    refills: true,
    openingAmount,
    createdAt: DAY,
    ...overrides,
  });
}

// A roof goal from before the budget's day.
export const roof = () =>
  makeGoal({
    id: "roof",
    priority: 1,
    targetAmount: 1000,
    createdAt: "2026-03-05",
  });

// What the ledger held before the budget, with no goal to take it.
export const savedEarlier = (amount: number) =>
  makeDeposit("2026-03-01", amount);
