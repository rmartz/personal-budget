import { describe, expect, it } from "vitest";

import { type BillEntry, billsPaidFrom } from "@/lib/bills/bill-entry";

function entry(id: string, bill: object): BillEntry {
  return { bill: { bill, id, name: id } } as unknown as BillEntry;
}

describe("billsPaidFrom", () => {
  it("names each Bill with the account or card it is paid from", () => {
    expect(
      billsPaidFrom([
        entry("rent", { payingAccountId: "thrift" }),
        entry("gym", { cardId: "rewards" }),
        entry("water", {}),
      ]),
    ).toEqual([
      { id: "rent", name: "rent", payingAccountId: "thrift" },
      { cardId: "rewards", id: "gym", name: "gym" },
      { id: "water", name: "water" },
    ]);
  });
});
