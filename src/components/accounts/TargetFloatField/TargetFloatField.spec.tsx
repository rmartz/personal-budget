import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TargetFloatField } from "@/components/accounts/TargetFloatField";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import { optionalLabelText } from "@/components/field-label/FieldLabel";

afterEach(cleanup);

describe("TargetFloatField", () => {
  it("passes on what is typed", () => {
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
        target: { value: "12x" },
      },
    );
    expect(onChange).toHaveBeenCalledExactlyOnceWith("12x");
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
    expect(
      screen
        .getByLabelText(optionalLabelText(TARGET_FLOAT_FIELD_COPY.label))
        .getAttribute("aria-describedby"),
    ).toBe("float-hint float-error");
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
