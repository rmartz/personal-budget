import { describe, expect, it } from "vitest";

import { billsByAccount } from "@/lib/reconciliation/bill-groups";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";

const window = { from: "2027-01-15", to: "2027-02-14" };
const rent = { ...makeBillPayment(), accountId: "a" };

describe("billsByAccount", () => {
  it("lists each account's payments with its name and window", () => {
    expect(
      billsByAccount(
        {
          payments: [rent],
          windows: [
            { accountId: "a", ...window },
            { accountId: "b", ...window },
          ],
        },
        [
          { id: "a", name: "Pursue Checking" },
          { id: "b", name: "Thrift Checking" },
        ],
      ),
    ).toEqual([
      {
        accountId: "a",
        accountName: "Pursue Checking",
        payments: [rent],
        window,
      },
      {
        accountId: "b",
        accountName: "Thrift Checking",
        payments: [],
        window,
      },
    ]);
  });
});
