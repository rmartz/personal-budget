import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReconcileSavedElsewhereView } from "./ReconcileSavedElsewhereView";
import { RECONCILE_SAVED_ELSEWHERE_VIEW_COPY as COPY } from "./ReconcileSavedElsewhereView.copy";

afterEach(cleanup);

describe("ReconcileSavedElsewhereView", () => {
  it("shows when the other copy was saved", () => {
    render(
      <ReconcileSavedElsewhereView
        onKeepEntries={vi.fn()}
        onUseSaved={vi.fn()}
        savedAt="Nov 30"
      />,
    );
    expect(screen.getByText(COPY.savedAt("Nov 30"))).toBeDefined();
  });

  it("keeps the user's values", () => {
    const onKeepEntries = vi.fn();
    render(
      <ReconcileSavedElsewhereView
        onKeepEntries={onKeepEntries}
        onUseSaved={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: COPY.actionKeepEntries }),
    );
    expect(onKeepEntries).toHaveBeenCalledTimes(1);
  });

  it("switches to the saved values", () => {
    const onUseSaved = vi.fn();
    render(
      <ReconcileSavedElsewhereView
        onKeepEntries={vi.fn()}
        onUseSaved={onUseSaved}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: COPY.actionUseSaved }));
    expect(onUseSaved).toHaveBeenCalledTimes(1);
  });
});
