import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";

afterEach(cleanup);

describe("GoalFormField", () => {
  it("reports what is typed", () => {
    const onValueChange = vi.fn();
    render(
      <GoalFormField
        id="goal-name"
        label="Name"
        value="Car"
        error={undefined}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Bike" },
    });
    expect(onValueChange).toHaveBeenCalledWith("Bike");
  });

  it("marks an optional field after its label", () => {
    render(
      <GoalFormField
        id="budget-cap"
        label="Cap"
        optional
        currency
        value=""
        error={undefined}
        onValueChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(optionalLabelText("Cap"))).toBeDefined();
  });

  it("passes emptyIsZero on, so a blank amount shows the 0.00 placeholder", () => {
    render(
      <GoalFormField
        id="bill-set-aside"
        label="Set aside"
        currency
        emptyIsZero
        value=""
        error={undefined}
        onValueChange={vi.fn()}
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>("Set aside").placeholder,
    ).toBe("0.00");
  });

  it("shows an empty date field's placeholder", () => {
    render(
      <GoalFormField
        id="bill-first-due"
        label="First due"
        type="date"
        placeholder="Select due date"
        value=""
        error={undefined}
        onValueChange={vi.fn()}
      />,
    );
    expect(screen.getByText("Select due date")).toBeDefined();
  });

  it("shows a currency field's text as a formatted amount", () => {
    render(
      <GoalFormField
        id="goal-target"
        label="Target"
        value="1500"
        error={undefined}
        onValueChange={vi.fn()}
        currency
      />,
    );
    expect(screen.getByLabelText<HTMLInputElement>("Target").value).toBe(
      "1,500.00",
    );
  });

  it("reports a currency field's typed amount as its text", () => {
    const onValueChange = vi.fn();
    render(
      <GoalFormField
        id="goal-target"
        label="Target"
        value=""
        error={undefined}
        onValueChange={onValueChange}
        currency
      />,
    );
    const input = screen.getByLabelText("Target");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "1,250.5" } });
    expect(onValueChange).toHaveBeenCalledWith("1250.5");
  });

  it("ties its error to the input", () => {
    render(
      <GoalFormField
        id="goal-name"
        label="Name"
        value=""
        error="Name is required."
        onValueChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("Name").getAttribute("aria-describedby")).toBe(
      screen.getByRole("alert").id,
    );
  });

  it("shows its note", () => {
    render(
      <GoalFormField
        id="goal-target"
        label="Target"
        note={<span>Under the input</span>}
        value=""
        error={undefined}
        onValueChange={vi.fn()}
      />,
    );
    expect(screen.getByText("Under the input")).toBeDefined();
  });

  it("keeps a describer it is given alongside its error", () => {
    render(
      <GoalFormField
        id="goal-target"
        label="Target"
        aria-describedby="goal-target-note"
        value=""
        error="Target is required."
        onValueChange={vi.fn()}
      />,
    );
    expect(
      screen.getByLabelText("Target").getAttribute("aria-describedby"),
    ).toBe("goal-target-error goal-target-note");
  });
});
