import { describe, expect, it } from "vitest";

import {
  defaultFirstDue,
  formCadence,
  loadedSchedule,
  monthEndDueDay,
  type ScheduleForm,
} from "@/components/bills/BillDialog/bill-form-schedule";
import { BILL_REPEATS, type BillRepeat } from "@/lib/bills/bill-repeat";
import type { CalendarDay } from "@/lib/dates";
import { type Cadence, nextDueDay } from "@/lib/schedule";

const newForm: ScheduleForm = {
  firstDue: "2027-01-01",
  repeat: "month",
  secondDay: "",
};

/** The fields of an Edit dialog opened on `today`. */
function makeEditForm(cadence: Cadence, today: CalendarDay): ScheduleForm {
  const loaded = loadedSchedule(cadence, today);
  const { firstDue, repeat, secondDay } = loaded;
  return { firstDue, loaded, repeat, secondDay };
}

// Due on the 31st, so its payment after February 10th is on the 28th.
const monthEnd: Cadence = { anchorOn: "2026-08-31", every: 1, unit: "month" };
const february = "2027-02-10";

describe("formCadence (#1291)", () => {
  it("refuses a second day that is the first due day's", () => {
    expect(
      formCadence({ ...newForm, repeat: "twiceMonthly", secondDay: "1" }),
    ).toBeUndefined();
  });

  it("defaults a blank second day to half a month later", () => {
    expect(formCadence({ ...newForm, repeat: "twiceMonthly" })).toMatchObject({
      secondDay: 15,
    });
  });
});

describe("defaultFirstDue (#1346)", () => {
  it("is the 1st of next month on a new monthly Bill", () => {
    expect(defaultFirstDue({ repeat: "month" }, "2027-01-10")).toBe(
      "2027-02-01",
    );
  });

  it("is next month's even on the 1st", () => {
    expect(defaultFirstDue({ repeat: "month" }, "2027-01-01")).toBe(
      "2027-02-01",
    );
  });

  it("goes into the next year", () => {
    expect(defaultFirstDue({ repeat: "month" }, "2026-12-29")).toBe(
      "2027-01-01",
    );
  });

  it.each(BILL_REPEATS.filter((repeat) => repeat !== "month"))(
    "leaves the day to be picked for %s",
    (repeat) => {
      expect(defaultFirstDue({ repeat }, "2027-01-10")).toBeUndefined();
    },
  );

  it("leaves an edited monthly Bill's day to be picked", () => {
    expect(
      defaultFirstDue(makeEditForm(monthEnd, february), february),
    ).toBeUndefined();
  });
});

describe("editing a Bill's schedule (#1340)", () => {
  it("opens on the next due day, not the first ever", () => {
    expect(makeEditForm(monthEnd, february).firstDue).toBe("2027-02-28");
  });

  it.each<Cadence>([
    monthEnd,
    { anchorOn: "2026-12-04", every: 2, unit: "week" },
    { anchorOn: "2026-12-01", every: 1, secondDay: 15, unit: "twiceMonthly" },
    { anchorOn: "2026-08-31", every: 1, secondDay: 28, unit: "twiceMonthly" },
  ])("keeps the stored schedule when it is left alone: $unit", (cadence) => {
    expect(formCadence(makeEditForm(cadence, february))).toEqual(cadence);
  });

  it("ignores a second day typed before going back to the stored choice", () => {
    const leapDay: Cadence = {
      anchorOn: "2024-02-29",
      every: 12,
      unit: "month",
    };
    expect(
      formCadence({ ...makeEditForm(leapDay, february), secondDay: "10" }),
    ).toEqual(leapDay);
  });

  it("keeps the 31st when only how often it repeats changes", () => {
    expect(
      formCadence({ ...makeEditForm(monthEnd, february), repeat: "quarter" }),
    ).toEqual({ anchorOn: "2026-08-31", every: 3, unit: "month" });
  });

  it("follows a new date", () => {
    expect(
      formCadence({
        ...makeEditForm(monthEnd, february),
        firstDue: "2027-02-20",
      }),
    ).toEqual({ anchorOn: "2027-02-20", every: 1, unit: "month" });
  });

  // Keeping the 31st in these would plan a payment before the date shown.
  it.each<{
    anchorOn: CalendarDay;
    every: number;
    repeat: BillRepeat;
    today: CalendarDay;
  }>([
    { anchorOn: "2026-11-30", every: 3, repeat: "month", today: "2027-01-10" },
    {
      anchorOn: "2026-11-30",
      every: 3,
      repeat: "twiceMonthly",
      today: "2027-01-10",
    },
    { anchorOn: "2026-08-31", every: 6, repeat: "month", today: "2026-10-10" },
    {
      anchorOn: "2026-08-31",
      every: 6,
      repeat: "quarter",
      today: "2026-10-10",
    },
    {
      anchorOn: "2026-08-31",
      every: 1,
      repeat: "twiceMonthly",
      today: february,
    },
    {
      anchorOn: "2026-08-31",
      every: 1,
      repeat: "twiceMonthly",
      today: "2027-04-02",
    },
  ])(
    "pays next on the date shown when every $every months from $anchorOn becomes $repeat",
    ({ anchorOn, every, repeat, today }) => {
      const form = {
        ...makeEditForm({ anchorOn, every, unit: "month" }, today),
        repeat,
      };
      const saved = formCadence(form);
      expect(saved && nextDueDay(saved, today)).toBe(form.firstDue);
    },
  );

  it("refuses a second day equal to the due day it falls back to", () => {
    expect(
      formCadence({
        ...makeEditForm(
          { anchorOn: "2026-11-30", every: 3, unit: "month" },
          "2027-01-10",
        ),
        repeat: "twiceMonthly",
        secondDay: "28",
      }),
    ).toBeUndefined();
  });
});

describe("monthEndDueDay (#1340)", () => {
  it("names the 31st when February's last day is shown", () => {
    expect(monthEndDueDay(makeEditForm(monthEnd, february))).toEqual({
      day: 31,
      kind: "kept",
    });
  });

  it("names nothing when the Bill is due on the day shown", () => {
    expect(
      monthEndDueDay(makeEditForm(monthEnd, "2027-03-10")),
    ).toBeUndefined();
  });

  it("names nothing once another date is chosen", () => {
    expect(
      monthEndDueDay({
        ...makeEditForm(monthEnd, february),
        firstDue: "2027-02-20",
      }),
    ).toBeUndefined();
  });

  it("says the day moves when a new second day comes before the date shown", () => {
    const form = makeEditForm(
      { anchorOn: "2026-12-05", every: 1, secondDay: 31, unit: "twiceMonthly" },
      "2027-04-10",
    );
    expect(monthEndDueDay({ ...form, secondDay: "20" })).toEqual({
      day: 30,
      from: 31,
      kind: "moved",
    });
  });

  it("names nothing once the Bill is due by the week", () => {
    expect(
      monthEndDueDay({ ...makeEditForm(monthEnd, february), repeat: "week" }),
    ).toBeUndefined();
  });
});
