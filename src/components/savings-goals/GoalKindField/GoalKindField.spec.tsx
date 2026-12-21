import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GoalKindField } from "@/components/savings-goals/GoalKindField";
import { GOAL_KIND_FIELD_COPY as COPY } from "@/components/savings-goals/GoalKindField/GoalKindField.copy";

afterEach(cleanup);

function option(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

describe("GoalKindField", () => {
  it("labels the toggle", () => {
    render(<GoalKindField value="single" onChange={vi.fn()} />);
    expect(screen.getByRole("group", { name: COPY.label })).toBeDefined();
  });

  it("presses the chosen kind", () => {
    render(<GoalKindField value="multi" onChange={vi.fn()} />);
    expect(option(COPY.multiOption).getAttribute("aria-pressed")).toBe("true");
  });

  it("reports the chosen kind", () => {
    const onChange = vi.fn();
    render(<GoalKindField value="single" onChange={onChange} />);
    fireEvent.click(option(COPY.multiOption));
    expect(onChange).toHaveBeenCalledWith("multi");
  });

  it("keeps the kind when the pressed one is pressed again", () => {
    const onChange = vi.fn();
    render(<GoalKindField value="single" onChange={onChange} />);
    fireEvent.click(option(COPY.singleOption));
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

  describe("locked to several purchases", () => {
    it("disables the toggle", () => {
      render(<GoalKindField value="multi" onChange={vi.fn()} singleLocked />);
      expect(option(COPY.singleOption).hasAttribute("disabled")).toBe(true);
    });

    it("says why", () => {
      render(<GoalKindField value="multi" onChange={vi.fn()} singleLocked />);
      expect(
        screen
          .getByRole("group", { name: COPY.label })
          .getAttribute("aria-describedby"),
      ).toBe(screen.getByText(COPY.singleLockedHint).id);
    });
  });

  describe("switching a goal with purchases to several", () => {
    function chooseMulti(onChange = vi.fn()) {
      render(<GoalKindField value="single" onChange={onChange} confirmMulti />);
      fireEvent.click(option(COPY.multiOption));
      return onChange;
    }

    it("asks first", () => {
      chooseMulti();
      expect(screen.getByText(COPY.confirmDescription)).toBeDefined();
    });

    it("does not switch before it is confirmed", () => {
      const onChange = chooseMulti();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("switches once confirmed", () => {
      const onChange = chooseMulti();
      fireEvent.click(option(COPY.confirmButton));
      expect(onChange).toHaveBeenCalledWith("multi");
    });

    it("keeps one purchase when cancelled", () => {
      const onChange = chooseMulti();
      fireEvent.click(option(COPY.confirmCancelButton));
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
