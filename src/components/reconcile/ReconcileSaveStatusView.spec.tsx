import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ReconcileSaveStatusView,
  type ReconcileSaveStatusViewProps,
} from "@/components/reconcile/ReconcileSaveStatusView";
import { RECONCILE_SAVE_STATUS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileSaveStatusView.copy";
import { dateTimeFormatter } from "@/lib/formatters";

afterEach(cleanup);

function renderStatus(props: Partial<ReconcileSaveStatusViewProps> = {}) {
  const onRetry = vi.fn();
  render(
    <ReconcileSaveStatusView onRetry={onRetry} status="idle" {...props} />,
  );
  return onRetry;
}

describe("ReconcileSaveStatusView", () => {
  it.each([
    ["saving", COPY.saving],
    ["saved", COPY.saved],
  ] as const)("says when it is %s", (status, text) => {
    renderStatus({ status });
    expect(screen.getByRole("status").textContent).toBe(text);
  });

  it("says nothing about saving before anything is edited", () => {
    renderStatus();
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("says when a save failed", () => {
    renderStatus({ status: "failed" });
    expect(screen.getByRole("alert").textContent).toContain(COPY.saveFailed);
  });

  it("retries a failed save", () => {
    const onRetry = renderStatus({ status: "failed" });
    fireEvent.click(screen.getByRole("button", { name: COPY.retry }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("offers no retry while nothing failed", () => {
    renderStatus({ status: "saved" });
    expect(screen.queryByRole("button", { name: COPY.retry })).toBeNull();
  });

  it("says when the inputs were last updated", () => {
    const updatedAt = new Date("2026-12-10T18:00:00.000Z");
    renderStatus({ updatedAt });
    expect(
      screen.getByText(COPY.lastUpdated(dateTimeFormatter.format(updatedAt))),
    ).toBeDefined();
  });

  it("says when nothing has been entered", () => {
    renderStatus();
    expect(screen.getByText(COPY.notEntered)).toBeDefined();
  });
});
