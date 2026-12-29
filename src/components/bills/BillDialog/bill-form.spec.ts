import { describe, expect, it } from "vitest";

import {
  type BillForm,
  billFormErrors,
  billFormOf,
  formCadence,
  replacedEditedCount,
} from "@/components/bills/BillDialog/bill-form";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog/BillDialog.copy";

const TODAY = "2026-12-28";

const rent: BillForm = {
  ...billFormOf(undefined),
  amount: "1800",
  firstDue: "2027-01-01",
  name: "Rent",
};

const errorsOf = (form: BillForm, isEdit = false) =>
  billFormErrors(form, isEdit, TODAY, undefined, String);

describe("formCadence (#1291)", () => {
  it("refuses a second day that is the first due day's", () => {
    expect(
      formCadence({ ...rent, repeat: "twiceMonthly", secondDay: "1" }),
    ).toBeUndefined();
  });

  it("defaults a blank second day to half a month later", () => {
    expect(formCadence({ ...rent, repeat: "twiceMonthly" })).toMatchObject({
      secondDay: 15,
    });
  });
});

describe("billFormErrors (#1291)", () => {
  it("refuses a new Bill first due before today", () => {
    expect(errorsOf({ ...rent, firstDue: "2026-12-01" }).firstDue).toBe(
      BILL_DIALOG_COPY.firstDueBeforeToday,
    );
  });

  it("lets an edit keep a first due day in the past", () => {
    expect(
      errorsOf({ ...rent, firstDue: "2026-12-01" }, true),
    ).not.toHaveProperty("firstDue");
  });
});

describe("replacedEditedCount (#1291)", () => {
  const before = { anchorOn: "2027-01-01", every: 1, unit: "month" as const };

  it("replaces none on the same schedule", () => {
    expect(replacedEditedCount(rent, before, 2, TODAY)).toBe(0);
  });

  it("replaces every edited payment on a new schedule", () => {
    expect(
      replacedEditedCount(
        { ...rent, firstDue: "2027-01-03" },
        before,
        2,
        TODAY,
      ),
    ).toBe(2);
  });
});
