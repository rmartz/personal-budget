import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DateInput } from "@/components/date-input/DateInput";

afterEach(cleanup);

const PLACEHOLDER = "Select due date";

function renderInput(value: string) {
  render(
    <DateInput
      aria-label="Due"
      placeholder={PLACEHOLDER}
      value={value}
      onChange={vi.fn()}
    />,
  );
  return screen.getByLabelText<HTMLInputElement>("Due");
}

describe("DateInput (#1340)", () => {
  it("shows its placeholder while empty", () => {
    renderInput("");
    expect(screen.getByText(PLACEHOLDER)).toBeDefined();
  });

  it("shows no placeholder over a date", () => {
    renderInput("2027-03-03");
    expect(screen.queryByText(PLACEHOLDER)).toBeNull();
  });

  it("keeps the browser's own date field", () => {
    expect(renderInput("").type).toBe("date");
  });

  it("leaves a half-typed date showing when it loses focus", () => {
    const input = renderInput("");
    // jsdom has no date segments to half type.
    Object.defineProperty(input, "validity", { value: { badInput: true } });
    fireEvent.blur(input);
    expect(screen.queryByText(PLACEHOLDER)).toBeNull();
  });
});
