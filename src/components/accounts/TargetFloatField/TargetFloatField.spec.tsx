import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TargetFloatField } from "@/components/accounts/TargetFloatField";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";

afterEach(cleanup);

describe("TargetFloatField", () => {
  it("passes on the typed amount", () => {
    const onChange = vi.fn();
    render(
      <TargetFloatField
        error={undefined}
        id="float"
        onChange={onChange}
        value=""
      />,
    );
    fireEvent.change(
      screen.getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label)),
      {
        target: { value: "2500.5" },
      },
    );
    expect(onChange).toHaveBeenCalledExactlyOnceWith("2500.5");
  });

  it("shows a stored reserve formatted as currency", () => {
    render(
      <TargetFloatField
        error={undefined}
        id="float"
        onChange={() => undefined}
        value="2500"
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(
        optionalLabelText(TARGET_FLOAT_FIELD_COPY.label),
      ).value,
    ).toBe("2,500.00");
  });

  it("shows a blank reserve as a greyed-out 0.00", () => {
    render(
      <TargetFloatField
        error={undefined}
        id="float"
        onChange={() => undefined}
        value=""
      />,
    );
    expect(
      screen
        .getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label))
        .getAttribute("placeholder"),
    ).toBe("0.00");
  });

  it("describes the input with its hint and error", () => {
    render(
      <TargetFloatField
        error={TARGET_FLOAT_FIELD_COPY.invalidError}
        id="float"
        onChange={() => undefined}
        value="-5"
      />,
    );
    const describedBy = screen
      .getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label))
      .getAttribute("aria-describedby")
      ?.split(" ");
    expect(describedBy).toEqual(
      expect.arrayContaining(["float-hint", "float-error"]),
    );
  });

  it("shows the hint below the field", () => {
    render(
      <TargetFloatField
        error={undefined}
        id="float"
        onChange={() => undefined}
        value=""
      />,
    );
    expect(document.getElementById("float-hint")?.textContent).toBe(
      TARGET_FLOAT_FIELD_COPY.hint,
    );
  });

  // happy-dom doesn't move focus on a label click; the LabelFocusesInput
  // story checks that in a real browser.
  it("ties its label to the input, so clicking the label focuses it", () => {
    render(
      <TargetFloatField
        error={undefined}
        id="float"
        onChange={() => undefined}
        value=""
      />,
    );
    expect(
      screen.getByText(TARGET_FLOAT_FIELD_COPY.label).getAttribute("for"),
    ).toBe(
      screen.getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label))
        .id,
    );
  });
});
