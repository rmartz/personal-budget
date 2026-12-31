import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  push: vi.fn(),
  ref: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientApp: vi.fn(() => ({ name: "mock-app" })),
}));

import { runTransaction } from "firebase/database";

import { moveSavingsGoal } from "@/services/savings-goals";

type Updater = (
  current: Record<string, unknown> | null,
) => Record<string, Record<string, unknown>> | null | undefined;

// Budgets and goals share one priority numbering as stored (#759).
const stored = {
  food: {
    name: "Food",
    targetAmount: 300,
    monthlyAmount: 100,
    priority: 1,
    refills: true,
  },
  trip: { name: "Trip", targetAmount: 3000, priority: 2, kind: "multi" },
  buffer: { name: "Buffer", targetAmount: 900, priority: 3, kind: "multi" },
  car: { name: "Car", targetAmount: 500, priority: 4, kind: "multi" },
};

afterEach(() => {
  vi.resetAllMocks();
});

/** Moves trip below buffer, and gives the transaction's update. */
async function move(): Promise<Updater> {
  vi.mocked(runTransaction).mockResolvedValue({
    committed: true,
    snapshot: { exists: () => true },
  } as never);
  await moveSavingsGoal("uid-1", "ledger-1", "trip", ["buffer", "trip", "car"]);
  return vi.mocked(runTransaction).mock.calls[0]?.[1] as Updater;
}

describe("moveSavingsGoal", () => {
  it("writes the move in one transaction", async () => {
    await move();
    expect(runTransaction).toHaveBeenCalledOnce();
  });

  it("gives the moved goal its new place's priority", async () => {
    const updater = await move();
    expect(updater(stored)?.["trip"]?.["priority"]).toBe(3);
  });

  it("moves the goal it passed up into its old place", async () => {
    const updater = await move();
    expect(updater(stored)?.["buffer"]?.["priority"]).toBe(2);
  });

  it("leaves the goals it didn't pass", async () => {
    const updater = await move();
    expect(updater(stored)?.["car"]?.["priority"]).toBe(4);
  });

  it("leaves the budgets, which order among themselves (#1064)", async () => {
    const updater = await move();
    expect(updater(stored)?.["food"]?.["priority"]).toBe(1);
  });

  it("writes nothing when a goal between them was added meanwhile (#915)", async () => {
    const updater = await move();
    expect(
      updater({
        ...stored,
        bike: { name: "Bike", targetAmount: 200, priority: 5, kind: "multi" },
      }),
    ).toBeUndefined();
  });

  it("writes nothing when the goals were reordered meanwhile (#915)", async () => {
    const updater = await move();
    expect(
      updater({
        ...stored,
        buffer: { ...stored.buffer, priority: 4 },
        car: { ...stored.car, priority: 3 },
      }),
    ).toBeUndefined();
  });

  it("writes nothing when the moved goal was closed meanwhile", async () => {
    const updater = await move();
    expect(
      updater({ ...stored, trip: { ...stored.trip, closedAt: "2026-02-01" } }),
    ).toBeUndefined();
  });

  it("writes nothing when the moved goal is gone", async () => {
    const updater = await move();
    const { food, buffer, car } = stored;
    expect(updater({ food, buffer, car })).toBeUndefined();
  });

  it("throws when the move is refused", async () => {
    vi.mocked(runTransaction).mockResolvedValue({
      committed: false,
      snapshot: { exists: () => true },
    } as never);
    await expect(
      moveSavingsGoal("uid-1", "ledger-1", "trip", ["buffer", "trip", "car"]),
    ).rejects.toThrow("Savings goal trip can't be moved");
  });
});

describe("moveSavingsGoal — a budget past a Bill on the other tab (#1346)", () => {
  const monthly = { anchorOn: "2027-01-01", every: 1, unit: "month" };
  const budget = { monthlyAmount: 100, refills: true };
  const mixed = {
    food: { ...budget, name: "Food", priority: 1 },
    rent: {
      bill: { nextDueOn: "2027-02-01" },
      cadence: monthly,
      name: "Rent",
      periodAmount: 600,
      priority: 2,
      refills: true,
    },
    fuel: { ...budget, name: "Fuel", priority: 3 },
  };

  it("orders all three as the drag left them", async () => {
    vi.mocked(runTransaction).mockResolvedValue({
      committed: true,
      snapshot: { exists: () => true },
    } as never);
    await moveSavingsGoal("uid-1", "ledger-1", "fuel", [
      "fuel",
      "food",
      "rent",
    ]);
    const updater = vi.mocked(runTransaction).mock.calls[0]?.[1] as Updater;
    const saved = updater(mixed) ?? {};
    expect(
      Object.keys(saved).sort(
        (a, b) =>
          Number(saved[a]?.["priority"]) - Number(saved[b]?.["priority"]),
      ),
    ).toEqual(["fuel", "food", "rent"]);
  });
});
