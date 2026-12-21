import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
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

  describe("locked to several purchases", () => {
    function renderLocked(singleLock: "budget" | "purchases" = "purchases") {
      render(
        <GoalKindField
          value="multi"
          onChange={vi.fn()}
          singleLock={singleLock}
        />,
      );
    }

    it("disables one purchase", () => {
      renderLocked();
      expect(button(COPY.singleOption).hasAttribute("disabled")).toBe(true);
    });

    it("keeps several purchases reachable from the keyboard", () => {
      renderLocked();
      expect(button(COPY.multiOption).hasAttribute("disabled")).toBe(false);
    });

    it("says why", () => {
      renderLocked();
      expect(
        screen
          .getByRole("group", { name: COPY.label })
          .getAttribute("aria-describedby"),
      ).toBe(screen.getByText(COPY.singleLockedHint.purchases).id);
    });

    it("says a budget refills", () => {
      renderLocked("budget");
      expect(screen.getByText(COPY.singleLockedHint.budget)).toBeDefined();
    });
  });

  it("says the kind is unavailable while it saves", () => {
    render(<GoalKindField value="single" onChange={vi.fn()} saving />);
    expect(
      [COPY.singleOption, COPY.multiOption].map((name) =>
        button(name).getAttribute("aria-disabled"),
      ),
    ).toEqual(["true", "true"]);
  });

  it("leaves one purchase enabled on a single-purchase goal however locked", () => {
    render(
      <GoalKindField
        value="single"
        onChange={vi.fn()}
        singleLock="purchases"
      />,
    );
    expect(button(COPY.singleOption).hasAttribute("disabled")).toBe(false);
  });

  it("explains a single-purchase goal however locked", () => {
    render(
      <GoalKindField
        value="single"
        onChange={vi.fn()}
        singleLock="purchases"
      />,
    );
    expect(screen.getByText(COPY.singleHint)).toBeDefined();
  });

  it("ignores presses while the kind saves", () => {
    const onChange = vi.fn();
    render(<GoalKindField value="single" onChange={onChange} saving />);
    fireEvent.click(button(COPY.multiOption));
    expect(onChange).not.toHaveBeenCalled();
  });

  describe("switching a goal with purchases to several", () => {
    function chooseMulti(onChange = vi.fn()) {
      render(<GoalKindField value="single" onChange={onChange} confirmMulti />);
      fireEvent.click(button(COPY.multiOption));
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

    it("hands focus back to several purchases once confirmed", async () => {
      chooseMulti();
      fireEvent.click(button(COPY.confirmButton));
      await waitFor(() => {
        expect(document.activeElement).toBe(button(COPY.multiOption));
      });
    });

    it("switches once confirmed", () => {
      const onChange = chooseMulti();
      fireEvent.click(button(COPY.confirmButton));
      expect(onChange).toHaveBeenCalledWith("multi");
    });

    it("keeps one purchase when cancelled", () => {
      const onChange = chooseMulti();
      fireEvent.click(button(COPY.confirmCancelButton));
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
