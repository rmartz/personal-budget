import type { Query } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { keepAcrossDays } from "@/hooks/keep-across-days";

function queryWithKey(queryKey: unknown[]) {
  return { queryKey } as unknown as Query<string, Error, string>;
}

describe("keepAcrossDays", () => {
  it("keeps the figures when only the day moved on", () => {
    const keep = keepAcrossDays<string>(["ledgers", "uid-1", "2027-01-01"]);
    expect(
      keep("yesterday's", queryWithKey(["ledgers", "uid-1", "2026-12-31"])),
    ).toBe("yesterday's");
  });

  it("drops them when anything else in the key changed", () => {
    const keep = keepAcrossDays<string>([
      "ledger-figures",
      "uid-1",
      "2027-01",
      "2027-01-01",
    ]);
    expect(
      keep(
        "December's",
        queryWithKey(["ledger-figures", "uid-1", "2026-12", "2026-12-31"]),
      ),
    ).toBeUndefined();
  });

  it("has nothing to keep on a first load", () => {
    const keep = keepAcrossDays<string>(["ledgers", "uid-1", "2027-01-01"]);
    expect(keep(undefined, undefined)).toBeUndefined();
  });
});
