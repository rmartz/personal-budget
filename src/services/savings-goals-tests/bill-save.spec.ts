import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/database", () => ({
  getDatabase: vi.fn(),
  push: vi.fn(() => ({ key: "phone" })),
  ref: vi.fn(),
  runTransaction: vi.fn(() => Promise.resolve({ committed: true })),
}));
vi.mock("@/lib/firebase/client", () => ({ getClientApp: vi.fn() }));
vi.mock("@/services/api-fetch", () => ({ fetchApi: vi.fn() }));

import { runTransaction } from "firebase/database";

import { fetchApi } from "@/services/api-fetch";
import { createSavingsGoal } from "@/services/savings-goals";

const budget = {
  name: "Phone",
  purchases: [],
  refills: true as const,
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" as const },
  periodAmount: 60,
};

beforeEach(() => {
  vi.mocked(fetchApi).mockReset();
  vi.mocked(fetchApi).mockResolvedValue(new Response(null, { status: 204 }));
  // The transaction runs its update once, on an empty ledger.
  vi.mocked(runTransaction).mockImplementation((_ref, apply) => {
    apply(null);
    return Promise.resolve({ committed: true } as never);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createSavingsGoal, for a Bill (#1291)", () => {
  it("writes the new Bill's payments straight away", async () => {
    await createSavingsGoal("uid-1", "ledger-1", {
      ...budget,
      bill: { nextDueOn: "2027-01-01" },
    });
    expect(fetchApi).toHaveBeenCalledExactlyOnceWith(
      "/api/bills/due-payments",
      {
        method: "POST",
      },
    );
  });

  it("asks for nothing for a record that isn't a Bill", async () => {
    await createSavingsGoal("uid-1", "ledger-1", budget);
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("keeps the save when writing the payments fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(fetchApi).mockRejectedValue(new Error("offline"));
    await expect(
      createSavingsGoal("uid-1", "ledger-1", {
        ...budget,
        bill: { nextDueOn: "2027-01-01" },
      }),
    ).resolves.toMatchObject({ id: "phone" });
  });
});

describe("createSavingsGoal's position (#1291)", () => {
  function createAmong(position?: "first" | "last") {
    vi.mocked(runTransaction).mockImplementation((_ref, apply) => {
      apply({
        rent: { name: "Rent", priority: 2, targetAmount: 100 },
      });
      return Promise.resolve({ committed: true } as never);
    });
    return createSavingsGoal(
      "uid-1",
      "ledger-1",
      budget,
      position === undefined ? undefined : { position },
    );
  }

  it("goes last by default", async () => {
    expect(await createAmong()).toMatchObject({ priority: 3 });
  });

  it("goes ahead of the open records when first", async () => {
    expect(await createAmong("first")).toMatchObject({ priority: 1 });
  });
});
