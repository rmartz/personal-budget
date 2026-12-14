import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReconcileSavedElsewhereView } from "./ReconcileSavedElsewhereView";
import { RECONCILE_SAVED_ELSEWHERE_VIEW_COPY as COPY } from "./ReconcileSavedElsewhereView.copy";

afterEach(cleanup);

describe("ReconcileSavedElsewhereView", () => {
  it("shows when the other copy was saved", () => {
    render(
      <ReconcileSavedElsewhereView
        changes={[]}
        onKeepEdits={vi.fn()}
        onUseSaved={vi.fn()}
        savedAt="Nov 30"
      />,
    );
    expect(screen.getByText(COPY.savedAt("Nov 30"))).toBeDefined();
  });

  it("keeps the user's changes", () => {
    const onKeepEdits = vi.fn();
    render(
      <ReconcileSavedElsewhereView
        changes={[]}
        onKeepEdits={onKeepEdits}
        onUseSaved={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: COPY.actionKeepEdits }));
    expect(onKeepEdits).toHaveBeenCalledTimes(1);
  });

  it("switches to the saved values", () => {
    const onUseSaved = vi.fn();
    render(
      <ReconcileSavedElsewhereView
        changes={[]}
        onKeepEdits={vi.fn()}
        onUseSaved={onUseSaved}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: COPY.actionUseSaved }));
    expect(onUseSaved).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["both amounts", 5500, 6300, "$5,500.00", "$6,300.00"],
    ["a value cleared here", undefined, 6300, COPY.blank, "$6,300.00"],
    ["a value blank there", 5500, undefined, "$5,500.00", COPY.blank],
  ])("lists a change with %s", (_name, entered, saved, here, there) => {
    render(
      <ReconcileSavedElsewhereView
        changes={[{ entered, id: "a1", label: "Checking", saved }]}
        onKeepEdits={vi.fn()}
        onUseSaved={vi.fn()}
      />,
    );
    expect(screen.getByRole("listitem").textContent).toBe(
      COPY.valueChange("Checking", here, there),
    );
  });

  it("says when no change differs any more", () => {
    render(
      <ReconcileSavedElsewhereView
        changes={[]}
        onKeepEdits={vi.fn()}
        onUseSaved={vi.fn()}
      />,
    );
    expect(screen.getByText(COPY.noChanges)).toBeDefined();
  });
});
