import { describe, expect, it } from "vitest";

import { holdingValuePaths } from "@/server/data/holding-value-paths";

const RECORDED_AT = new Date("2026-12-20T18:00:00Z");

describe("holdingValuePaths", () => {
  it("records a holding balance as the user's day's value", () => {
    expect(
      holdingValuePaths(
        "2026-12",
        { holdingBalances: { stocks: 1234.5 }, valuesDate: "2026-12-20" },
        RECORDED_AT,
      ),
    ).toEqual({
      "holdingValues/2026-12-20_stocks": {
        date: "2026-12-20",
        holdingId: "stocks",
        recordedAt: "2026-12-20T18:00:00.000Z",
        value: 1234.5,
      },
    });
  });

  it("removes the day's value when the balance is cleared", () => {
    expect(
      holdingValuePaths(
        "2026-12",
        { holdingBalances: { stocks: null }, valuesDate: "2026-12-20" },
        RECORDED_AT,
      ),
    ).toEqual({ "holdingValues/2026-12-20_stocks": null });
  });

  it("records nothing for a day outside the month", () => {
    expect(
      holdingValuePaths(
        "2026-11",
        { holdingBalances: { stocks: 1234.5 }, valuesDate: "2026-12-20" },
        RECORDED_AT,
      ),
    ).toEqual({});
  });

  it("records nothing for a patch with no holding balance", () => {
    expect(
      holdingValuePaths(
        "2026-12",
        { accountBalances: { checking: 50 }, valuesDate: "2026-12-20" },
        RECORDED_AT,
      ),
    ).toEqual({});
  });
});
