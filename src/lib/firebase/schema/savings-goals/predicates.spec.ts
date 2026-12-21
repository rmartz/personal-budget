import { describe, expect, it } from "vitest";

import { splitBudgets } from "@/lib/firebase/schema/savings-goals";

describe("splitBudgets", () => {
  const records = [
    { id: "trip" },
    { id: "food", refills: true as const },
    { id: "roof" },
  ];

  it("takes out the budgets", () => {
    expect(splitBudgets(records).budgets.map((r) => r.id)).toEqual(["food"]);
  });

  it("leaves the goals proper, in order", () => {
    expect(splitBudgets(records).goals.map((r) => r.id)).toEqual([
      "trip",
      "roof",
    ]);
  });
});
