import { describe, expect, it } from "vitest";

import {
  groupByMonthNewestFirst,
  withCashCapChanges,
} from "@/components/ledger-transactions/history-rows";
import type { CashCapChange } from "@/lib/ledgers/cash-cap";
import type { OpeningCashCap } from "@/lib/ledgers/cash-cap-history";

function makeChange(day: string): CashCapChange {
  return { day, kind: "changed", cashCap: 500, previousCashCap: 200 };
}

/** Each row as a short label: a transaction's id, or `cap <day>`. */
function labels(
  transactions: { id: string; date: string }[],
  changes: CashCapChange[],
  opening?: OpeningCashCap,
) {
  return withCashCapChanges(transactions, changes, opening).map((row) => {
    switch (row.kind) {
      case "cashCapChange":
        return `cap ${row.change.day}`;
      case "openingCashCap":
        return `opening ${row.opening.day}`;
      case "transaction":
        return row.transaction.id;
    }
  });
}

describe("withCashCapChanges", () => {
  it("starts with the opening cap when one is given (#1161)", () => {
    expect(
      labels([{ id: "a", date: "2026-03-02" }], [makeChange("2026-03-05")], {
        cashCap: 1000,
        day: "2026-03-01",
      }),
    ).toEqual(["opening 2026-03-01", "a", "cap 2026-03-05"]);
  });

  it("puts a change ahead of the transactions on its day", () => {
    expect(
      labels(
        [
          { id: "a", date: "2026-03-04" },
          { id: "b", date: "2026-03-05" },
          { id: "c", date: "2026-03-05" },
        ],
        [makeChange("2026-03-05")],
      ),
    ).toEqual(["a", "cap 2026-03-05", "b", "c"]);
  });

  it("puts a change between the days around it", () => {
    expect(
      labels(
        [
          { id: "a", date: "2026-03-04" },
          { id: "b", date: "2026-03-09" },
        ],
        [makeChange("2026-03-06")],
      ),
    ).toEqual(["a", "cap 2026-03-06", "b"]);
  });

  it("keeps changes before the first transaction and after the last", () => {
    expect(
      labels(
        [{ id: "a", date: "2026-03-04" }],
        [makeChange("2026-03-01"), makeChange("2026-03-10")],
      ),
    ).toEqual(["cap 2026-03-01", "a", "cap 2026-03-10"]);
  });

  it("puts changes given out of order into day order", () => {
    expect(
      labels(
        [{ id: "a", date: "2026-03-04" }],
        [makeChange("2026-03-10"), makeChange("2026-03-01")],
      ),
    ).toEqual(["cap 2026-03-01", "a", "cap 2026-03-10"]);
  });

  it("lists the transactions alone without changes", () => {
    expect(labels([{ id: "a", date: "2026-03-04" }], [])).toEqual(["a"]);
  });
});

describe("groupByMonthNewestFirst", () => {
  function monthsOf(transactions: { id: string; date: string }[]) {
    return groupByMonthNewestFirst(withCashCapChanges(transactions, [])).map(
      ({ month, rows }) => ({
        month,
        ids: rows.map((row) =>
          row.kind === "transaction" ? row.transaction.id : "cap",
        ),
      }),
    );
  }

  it("puts the newest month first, its rows newest first", () => {
    expect(
      monthsOf([
        { id: "a", date: "2026-01-04" },
        { id: "b", date: "2026-03-01" },
        { id: "c", date: "2026-03-20" },
      ]),
    ).toEqual([
      { month: "2026-03", ids: ["c", "b"] },
      { month: "2026-01", ids: ["a"] },
    ]);
  });

  it("keeps a cap change below its day's transactions", () => {
    const rows = groupByMonthNewestFirst(
      withCashCapChanges(
        [
          { id: "a", date: "2026-03-04" },
          { id: "b", date: "2026-03-05" },
        ],
        [makeChange("2026-03-05")],
      ),
    )[0]?.rows.map((row) =>
      row.kind === "transaction" ? row.transaction.id : "cap",
    );
    expect(rows).toEqual(["b", "cap", "a"]);
  });

  it("gives a month with only a cap change its own group", () => {
    const months = groupByMonthNewestFirst(
      withCashCapChanges(
        [{ id: "a", date: "2026-01-04" }],
        [makeChange("2026-02-10")],
      ),
    ).map(({ month }) => month);
    expect(months).toEqual(["2026-02", "2026-01"]);
  });
});
