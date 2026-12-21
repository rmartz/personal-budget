import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GoalKindField } from "@/components/savings-goals/GoalKindField";
import { GOAL_KIND_FIELD_COPY as COPY } from "@/components/savings-goals/GoalKindField/GoalKindField.copy";

afterEach(cleanup);

function button(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

describe("GoalKindField", () => {
  it("labels the toggle", () => {
    render(<GoalKindField value="single" onChange={vi.fn()} />);
    expect(screen.getByRole("group", { name: COPY.label })).toBeDefined();
  });

  it("presses the chosen kind", () => {
    render(<GoalKindField value="multi" onChange={vi.fn()} />);
    expect(button(COPY.multiOption).getAttribute("aria-pressed")).toBe("true");
  });

  it("reports the chosen kind", () => {
    const onChange = vi.fn();
    render(<GoalKindField value="single" onChange={onChange} />);
    fireEvent.click(button(COPY.multiOption));
    expect(onChange).toHaveBeenCalledWith("multi");
  });

  it("keeps the kind when the pressed one is pressed again", () => {
    const onChange = vi.fn();
    render(<GoalKindField value="single" onChange={onChange} />);
    fireEvent.click(button(COPY.singleOption));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("explains a single-purchase goal", () => {
    render(<GoalKindField value="single" onChange={vi.fn()} />);
    expect(screen.getByText(COPY.singleHint)).toBeDefined();
  });

  it("explains a multi-purchase goal", () => {
    render(<GoalKindField value="multi" onChange={vi.fn()} />);
    expect(screen.getByText(COPY.multiHint)).toBeDefined();
  });

  it("says the kind is unavailable while it saves", () => {
    render(<GoalKindField value="single" onChange={vi.fn()} saving />);
    expect(
      [COPY.singleOption, COPY.multiOption].map((name) =>
        button(name).getAttribute("aria-disabled"),
      ),
    ).toEqual(["true", "true"]);
  });

  it("ignores presses while the kind saves", () => {
    const onChange = vi.fn();
    render(<GoalKindField value="single" onChange={onChange} saving />);
    fireEvent.click(button(COPY.multiOption));
    expect(onChange).not.toHaveBeenCalled();
  });
});
