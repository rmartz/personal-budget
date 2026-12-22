import { describe, expect, it } from "vitest";

import { cashCapHistory } from "@/lib/ledgers/cash-cap-history";

const start = { date: "2026-12-01", kind: "startingBalance" } as const;

describe("cashCapHistory", () => {
  it("opens with the cap a ledger was created with", () => {
    expect(
      cashCapHistory({ cashCap: 1000, createdOn: "2026-12-01" }, [start]),
    ).toEqual({ changes: [], opening: { cashCap: 1000, day: "2026-12-01" } });
  });

  it("folds a cap change on the starting balance's day into the opening", () => {
    expect(
      cashCapHistory(
        {
          cashCap: 1500,
          createdOn: "2026-12-01",
          priorSettings: { "2026-12-01": { cashCap: 1000 } },
        },
        [start],
      ),
    ).toEqual({ changes: [], opening: { cashCap: 1500, day: "2026-12-01" } });
  });

  it("keeps a later cap change as a change", () => {
    expect(
      cashCapHistory(
        {
          cashCap: 1500,
          createdOn: "2026-12-01",
          priorSettings: { "2026-12-08": { cashCap: 1000 } },
        },
        [start],
      ).changes,
    ).toEqual([
      {
        cashCap: 1500,
        day: "2026-12-08",
        kind: "changed",
        previousCashCap: 1000,
      },
    ]);
  });

  it("opens with the cap in force before a later change", () => {
    expect(
      cashCapHistory(
        {
          cashCap: 1500,
          createdOn: "2026-12-01",
          priorSettings: { "2026-12-08": { cashCap: 1000 } },
        },
        [start],
      ).opening,
    ).toEqual({ cashCap: 1000, day: "2026-12-01" });
  });

  it("opens on the creation day without a starting balance", () => {
    expect(
      cashCapHistory({ cashCap: 1000, createdOn: "2026-12-01" }, [
        { date: "2026-12-03" },
      ]).opening,
    ).toEqual({ cashCap: 1000, day: "2026-12-01" });
  });

  it("opens with nothing when a transaction comes first", () => {
    expect(
      cashCapHistory({ cashCap: 1000, createdOn: "2026-12-05" }, [
        { date: "2026-12-03" },
      ]),
    ).toEqual({ changes: [] });
  });

  it("keeps every change on an older ledger with no creation day", () => {
    expect(
      cashCapHistory(
        { cashCap: 1000, priorSettings: { "2026-12-05": { cashCap: 500 } } },
        [{ date: "2026-12-08" }],
      ).changes,
    ).toHaveLength(1);
  });

  it("opens with no cap row when the cap is removed on the opening day", () => {
    expect(
      cashCapHistory(
        {
          createdOn: "2026-12-01",
          priorSettings: { "2026-12-01": { cashCap: 1000 } },
        },
        [start],
      ),
    ).toEqual({ changes: [] });
  });

  it("opens with a cap set on the creation day, not as a change", () => {
    expect(
      cashCapHistory(
        {
          cashCap: 1000,
          createdOn: "2026-12-01",
          priorSettings: { "2026-12-01": { cashCap: undefined } },
        },
        [start],
      ),
    ).toEqual({ changes: [], opening: { cashCap: 1000, day: "2026-12-01" } });
  });

  it("folds a change dated before the opening day into it", () => {
    expect(
      cashCapHistory(
        {
          cashCap: 1000,
          createdOn: "2026-12-01",
          priorSettings: { "2026-11-30": { cashCap: 500 } },
        },
        [start],
      ),
    ).toEqual({ changes: [], opening: { cashCap: 1000, day: "2026-12-01" } });
  });

  it("opens on the starting balance's day on an older ledger", () => {
    expect(cashCapHistory({ cashCap: 1000 }, [start]).opening).toEqual({
      cashCap: 1000,
      day: "2026-12-01",
    });
  });

  it("opens with no cap row for a ledger with no cap", () => {
    expect(cashCapHistory({ createdOn: "2026-12-01" }, [start])).toEqual({
      changes: [],
    });
  });
});
