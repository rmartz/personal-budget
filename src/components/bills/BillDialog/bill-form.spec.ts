import { describe, expect, it } from "vitest";

import {
  type BillForm,
  billFormErrors,
  billFormOf,
  formCadence,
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

const billOf = (cadence: Cadence): BillInput => ({
  cadence,
  isFixed: true,
  name: "Rent",
  periodAmount: 1800,
});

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

describe("editing a Bill's schedule (#1340)", () => {
  // Due on the 31st, so its payment after February 10th is on the 28th.
  const monthEnd: Cadence = { anchorOn: "2026-08-31", every: 1, unit: "month" };
  const february = "2027-02-10";

  it("opens on the next due day, not the first ever", () => {
    expect(billFormOf(billOf(monthEnd), february).firstDue).toBe("2027-02-28");
  });

  it.each<Cadence>([
    monthEnd,
    { anchorOn: "2026-12-04", every: 2, unit: "week" },
    { anchorOn: "2026-12-01", every: 1, secondDay: 15, unit: "twiceMonthly" },
    { anchorOn: "2026-08-31", every: 1, secondDay: 28, unit: "twiceMonthly" },
  ])("keeps the stored schedule when it is left alone: $unit", (cadence) => {
    const form = billFormOf(billOf(cadence), february);
    expect(formCadence({ ...form, amount: "1900" })).toEqual(cadence);
    expect(billFormErrors(form, true, february, undefined, String)).toEqual({});
  });

  it("keeps the 31st when only how often it repeats changes", () => {
    const form = billFormOf(billOf(monthEnd), february);
    expect(formCadence({ ...form, repeat: "quarter" })).toEqual({
      anchorOn: "2026-08-31",
      every: 3,
      unit: "month",
    });
  });

  it("follows a new date", () => {
    const form = billFormOf(billOf(monthEnd), february);
    expect(formCadence({ ...form, firstDue: "2027-02-20" })).toEqual({
      anchorOn: "2027-02-20",
      every: 1,
      unit: "month",
    });
  });
});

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
      billOf({ anchorOn: "2026-12-27", every: 1, unit: "month" }),
      "2026-12-27",
    );
    expect(errorsOf(opened, true)).toEqual({});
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
