import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TargetFloatField } from "@/components/accounts/TargetFloatField";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";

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
    fireEvent.change(screen.getByLabelText(TARGET_FLOAT_FIELD_COPY.label), {
      target: { value: "12x" },
    });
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
        .getByLabelText(TARGET_FLOAT_FIELD_COPY.label)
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

  it("explains the reserve when its label is focused", () => {
    render(
      <TargetFloatField
        error={undefined}
        id="float"
        onChange={() => undefined}
        value=""
      />,
    );
    act(() => {
      screen.getByRole("button").focus();
    });
    expect(
      document.querySelector('[data-slot="tooltip-content"]')?.textContent,
    ).toBe(TARGET_FLOAT_FIELD_COPY.explanation);
  });
});
