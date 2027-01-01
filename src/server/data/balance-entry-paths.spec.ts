import { describe, expect, it } from "vitest";

import { paidMarkPaths } from "@/server/data/balance-entry-paths";

describe("paidMarkPaths (#1352)", () => {
  it("names each payment by its own path", () => {
    const notPaid = { accountId: "checking", enteredOn: "2026-12-06" };
    expect(
      paidMarkPaths(
        {
          paidBillPayments: {
            "phone_2026-12-01": null,
            "rent_2026-12-01": true,
            "water_2026-12-01": notPaid,
          },
        },
        new Date("2026-12-06T18:00:00.000Z"),
      ),
    ).toEqual({
      "paidBillPayments/phone_2026-12-01": null,
      "paidBillPayments/rent_2026-12-01": true,
      "paidBillPayments/water_2026-12-01": notPaid,
    });
  });

  it("bounds the day of a paid mark sent by a clock ahead (#1384)", () => {
    expect(
      paidMarkPaths(
        {
          paidBillPayments: {
            rent: { accountId: "checking", paidOn: "2027-03-01" },
          },
        },
        new Date("2026-12-06T06:00:00.000Z"),
      ),
    ).toEqual({
      "paidBillPayments/rent": { accountId: "checking", paidOn: "2026-12-06" },
    });
  });
});
