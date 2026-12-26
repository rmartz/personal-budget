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
  return withCashCapChanges(transactions, changes, opening).map((row) =>
    row.kind === "transaction"
      ? row.transaction.id
      : `${row.change.kind === "opening" ? "opening" : "cap"} ${row.change.day}`,
  );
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

describe("withCashCapChanges with back-to-back changes", () => {
  /** Each cap row as `<kind> <day> <cap>`, each transaction as its id. */
  function capLabels(
    transactions: { id: string; date: string }[],
    changes: CashCapChange[],
    opening?: OpeningCashCap,
  ) {
    return withCashCapChanges(transactions, changes, opening).map((row) => {
      if (row.kind === "transaction") return row.transaction.id;
      const { change } = row;
      const cap = change.kind === "removed" ? "none" : String(change.cashCap);
      const from =
        change.kind === "changed" || change.kind === "removed"
          ? ` from ${String(change.previousCashCap)}`
          : "";
      return `${change.kind} ${change.day} ${cap}${from}`;
    });
  }

  function changed(day: string, from: number, to: number): CashCapChange {
    return { day, kind: "changed", previousCashCap: from, cashCap: to };
  }

  it("shows changes with no transaction between them as the latest", () => {
    expect(
      capLabels(
        [{ id: "start", date: "2026-12-22" }],
        [
          changed("2026-12-23", 60_000, 80_000),
          changed("2026-12-25", 80_000, 100_000),
        ],
      ),
    ).toEqual(["start", "changed 2026-12-25 100000 from 60000"]);
  });

  it("keeps changes a transaction parts", () => {
    expect(
      capLabels(
        [
          { id: "a", date: "2026-03-01" },
          { id: "b", date: "2026-03-05" },
        ],
        [changed("2026-03-03", 100, 200), changed("2026-03-07", 200, 300)],
      ),
    ).toEqual([
      "a",
      "changed 2026-03-03 200 from 100",
      "b",
      "changed 2026-03-07 300 from 200",
    ]);
  });

  it("merges each month's changes apart from the next month's", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-01-04" }],
        [
          changed("2026-01-10", 50, 100),
          changed("2026-01-20", 100, 200),
          changed("2026-02-03", 200, 300),
          changed("2026-02-09", 300, 400),
        ],
      ),
    ).toEqual([
      "a",
      "changed 2026-01-20 200 from 50",
      "changed 2026-02-09 400 from 200",
    ]);
  });

  it("keeps both changes of a round trip across months", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-01-04" }],
        [changed("2026-01-20", 100, 200), changed("2026-02-03", 200, 100)],
      ),
    ).toEqual([
      "a",
      "changed 2026-01-20 200 from 100",
      "changed 2026-02-03 100 from 200",
    ]);
  });

  it("drops only the month whose changes end where they began", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-01-04" }],
        [
          changed("2026-01-10", 100, 200),
          changed("2026-01-20", 200, 100),
          changed("2026-02-03", 100, 300),
        ],
      ),
    ).toEqual(["a", "changed 2026-02-03 300 from 100"]);
  });

  it("merges a run over three months month by month", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-01-04" }],
        [
          changed("2026-01-10", 100, 200),
          changed("2026-02-10", 200, 300),
          changed("2026-02-20", 300, 400),
          changed("2026-03-10", 400, 500),
        ],
      ),
    ).toEqual([
      "a",
      "changed 2026-01-10 200 from 100",
      "changed 2026-02-20 400 from 200",
      "changed 2026-03-10 500 from 400",
    ]);
  });

  it("merges changes on the same day as the transaction after them", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-03-05" }],
        [changed("2026-03-01", 100, 200), changed("2026-03-05", 200, 300)],
      ),
    ).toEqual(["changed 2026-03-05 300 from 100", "a"]);
  });

  it("calls a cap set then changed a cap set, to the latest cap", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-03-01" }],
        [
          { day: "2026-03-02", kind: "set", cashCap: 100 },
          changed("2026-03-04", 100, 200),
        ],
      ),
    ).toEqual(["a", "set 2026-03-04 200"]);
  });

  it("calls a cap changed then removed a removal", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-03-01" }],
        [
          changed("2026-03-02", 100, 200),
          { day: "2026-03-04", kind: "removed", previousCashCap: 200 },
        ],
      ),
    ).toEqual(["a", "removed 2026-03-04 none from 100"]);
  });

  it("shows nothing for changes that end at the cap they started from", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-03-01" }],
        [changed("2026-03-02", 100, 200), changed("2026-03-04", 200, 100)],
      ),
    ).toEqual(["a"]);
  });

  it("keeps the opening cap apart from a change right after it", () => {
    expect(
      capLabels(
        [{ id: "a", date: "2026-03-05" }],
        [changed("2026-03-02", 100, 200)],
        {
          cashCap: 100,
          day: "2026-03-01",
        },
      ),
    ).toEqual([
      "opening 2026-03-01 100",
      "changed 2026-03-02 200 from 100",
      "a",
    ]);
  });
});
