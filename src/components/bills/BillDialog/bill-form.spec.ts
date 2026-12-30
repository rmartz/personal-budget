import { describe, expect, it } from "vitest";

import {
  type BillForm,
  billFormErrors,
  billFormOf,
  replannedEdited,
} from "@/components/bills/BillDialog/bill-form";
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import type { BillInput } from "@/lib/bills/bill-input";
import type { Cadence } from "@/lib/schedule";

const TODAY = "2026-12-28";

const rent: BillForm = {
  ...billFormOf(undefined, TODAY),
  amount: "1800",
  firstDue: "2027-01-01",
  name: "Rent",
};

const makeBillInput = (cadence: Cadence): BillInput => ({
  cadence,
  isFixed: true,
  name: "Rent",
  periodAmount: 1800,
});

const errorsOf = (form: BillForm, isEdit = false) =>
  billFormErrors(form, isEdit, TODAY, undefined, String);

describe("billFormErrors (#1291)", () => {
  it("refuses a new Bill first due before today", () => {
    expect(errorsOf({ ...rent, firstDue: "2026-12-01" }).firstDue).toBe(
      BILL_DIALOG_COPY.firstDueBeforeToday,
    );
  });

  it("refuses an edit whose next due day is before today", () => {
    expect(errorsOf({ ...rent, firstDue: "2026-12-01" }, true).firstDue).toBe(
      BILL_DIALOG_COPY.nextDueBeforeToday,
    );
  });

  it("lets an edit opened before midnight keep yesterday's due day", () => {
    const opened = billFormOf(
      makeBillInput({ anchorOn: "2026-12-27", every: 1, unit: "month" }),
      "2026-12-27",
    );
    expect(errorsOf(opened, true)).toEqual({});
  });
});

describe("billFormErrors on an untouched edit (#1340)", () => {
  it("accepts a next due day a shorter month moved", () => {
    const form = billFormOf(
      makeBillInput({
        anchorOn: "2026-08-31",
        every: 1,
        secondDay: 28,
        unit: "twiceMonthly",
      }),
      "2027-02-10",
    );
    expect(billFormErrors(form, true, "2027-02-10", undefined, String)).toEqual(
      {},
    );
  });
});

describe("replannedEdited (#1291)", () => {
  const before = { anchorOn: "2027-01-01", every: 1, unit: "month" as const };

  it("re-plans nothing on the same schedule", () => {
    expect(replannedEdited(rent, before, 2, TODAY)).toBeUndefined();
  });

  it("re-plans every edited payment on a new schedule", () => {
    expect(
      replannedEdited({ ...rent, firstDue: "2027-01-03" }, before, 2, TODAY),
    ).toBe(2);
  });
});
