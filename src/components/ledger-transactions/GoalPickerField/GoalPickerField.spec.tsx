import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  GOAL_PICKER_FIELD_COPY,
  GoalPickerField,
  type GoalPickerFieldProps,
  type GoalPickerOption,
  isGoalChoiceValid,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { formatCalendarDay } from "@/lib/calendar-day";

afterEach(cleanup);

const options: GoalPickerOption[] = [
  {
    id: "eating-out",
    name: "Eating Out",
    kind: "budget",
    createdAt: "2026-01-01",
  },
  { id: "trip", name: "Trip", kind: "goal", createdAt: "2026-01-01" },
  { id: "clothes", name: "Clothes", kind: "budget", createdAt: "2026-03-15" },
];

const label = "Pick One";

function renderField(props: Partial<GoalPickerFieldProps> = {}) {
  const onChange = vi.fn();
  render(
    <GoalPickerField
      label={label}
      options={options}
      kinds={["budget"]}
      value=""
      date="2026-03-20"
      onChange={onChange}
      {...props}
    />,
  );
  return onChange;
}

function shownOptions() {
  return screen.getAllByRole("option").map((o) => o.textContent);
}

describe("GoalPickerField", () => {
  it("offers none first, then the options of its kinds", () => {
    renderField();
    expect(shownOptions()).toEqual([
      GOAL_PICKER_FIELD_COPY.none,
      "Eating Out",
      "Clothes",
    ]);
  });

  it("names the empty choice as the caller asks", () => {
    renderField({ kinds: ["goal"], noneLabel: "Every one of them" });
    expect(shownOptions()[0]).toBe("Every one of them");
  });

  it("shows a disabled choice with its hint", () => {
    renderField({ disabled: true, hint: "Locked for now" });
    expect(
      screen.getByLabelText<HTMLSelectElement>(optionalLabelText(label))
        .disabled,
    ).toBe(true);
    expect(screen.getByText("Locked for now")).toBeDefined();
  });

  it("offers goals and budgets together when asked for both", () => {
    renderField({ kinds: ["budget", "goal"] });
    expect(shownOptions()).toHaveLength(4);
  });

  it("hands back the picked option's id", () => {
    const onChange = renderField();
    fireEvent.change(screen.getByLabelText(optionalLabelText(label)), {
      target: { value: "clothes" },
    });
    expect(onChange).toHaveBeenCalledWith("clothes");
  });

  it("says when the date is before the option began, when it checks", () => {
    renderField({ value: "clothes", date: "2026-03-01", checksStartDay: true });
    expect(screen.getByRole("alert").textContent).toBe(
      GOAL_PICKER_FIELD_COPY.tooEarly(
        "Clothes",
        formatCalendarDay("2026-03-15"),
      ),
    );
  });

  it("lets any date stand when it doesn't check", () => {
    renderField({ value: "clothes", date: "2026-03-01" });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("isGoalChoiceValid", () => {
  it("accepts none", () => {
    expect(isGoalChoiceValid(options, "", "2020-01-01")).toBe(true);
  });

  it("refuses an option created after the date", () => {
    expect(
      isGoalChoiceValid(options, "clothes", "2026-03-14", {
        checksStartDay: true,
      }),
    ).toBe(false);
  });

  it("lets any date stand when it doesn't check", () => {
    expect(isGoalChoiceValid(options, "clothes", "2026-03-14")).toBe(true);
  });
});

describe("offeredGoalChoice", () => {
  it("keeps an offered choice", () => {
    expect(offeredGoalChoice(options, "trip")).toBe("trip");
  });

  it("reads a choice that has gone as none", () => {
    expect(offeredGoalChoice(options, "deleted")).toBe("");
  });
});
