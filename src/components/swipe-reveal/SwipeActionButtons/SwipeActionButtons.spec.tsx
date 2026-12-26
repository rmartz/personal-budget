import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SwipeActionButtons } from "@/components/swipe-reveal/SwipeActionButtons";

afterEach(cleanup);

describe("SwipeActionButtons", () => {
  it("shows the actions in the order given", () => {
    render(
      <SwipeActionButtons
        actions={[
          { label: "Edit", onSelect: vi.fn() },
          { label: "Delete", onSelect: vi.fn(), tone: "destructive" },
        ]}
        onClose={vi.fn()}
      />,
    );
    expect(
      screen.getAllByRole("button").map((button) => button.textContent),
    ).toEqual(["Edit", "Delete"]);
  });

  it("closes the row, then runs the action", () => {
    const calls: string[] = [];
    render(
      <SwipeActionButtons
        actions={[{ label: "Edit", onSelect: () => calls.push("edit") }]}
        onClose={() => calls.push("close")}
      />,
    );
    fireEvent.click(screen.getByText("Edit"));
    expect(calls).toEqual(["close", "edit"]);
  });

  it("keeps the buttons out of the tab order", () => {
    render(
      <SwipeActionButtons
        actions={[{ label: "Edit", onSelect: vi.fn() }]}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Edit").getAttribute("tabindex")).toBe("-1");
  });

  it("colours a destructive action apart from the rest", () => {
    render(
      <SwipeActionButtons
        actions={[
          { label: "Edit", onSelect: vi.fn() },
          { label: "Delete", onSelect: vi.fn(), tone: "destructive" },
        ]}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Delete").className).toContain("bg-destructive");
    expect(screen.getByText("Edit").className).not.toContain("bg-destructive");
  });
});
