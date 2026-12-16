import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { RECONCILE_FIELD_SAVE_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileFieldSaveView.copy";

afterEach(cleanup);

const ID = "checking-save";
const LABEL = "Checking";

function mark() {
  const element = document.getElementById(ID);
  if (element === null) throw new Error("mark not rendered");
  return element;
}

describe("ReconcileFieldSaveView", () => {
  it("shows a still dot labelled as not saved yet while waiting", () => {
    render(
      <ReconcileFieldSaveView
        id={ID}
        label={LABEL}
        save={{ edit: 1, state: "pending" }}
      />,
    );
    const icon = screen.getByRole("img", { name: COPY.pending });
    expect(icon.innerHTML).not.toContain("animate-spin");
  });

  it("keeps the waiting dot in the spinner's slot, so nothing shifts", () => {
    render(
      <ReconcileFieldSaveView
        id={ID}
        label={LABEL}
        save={{ edit: 1, state: "pending" }}
      />,
    );
    const icon = screen.getByRole("img", { name: COPY.pending });
    expect(icon.classList.contains("size-4")).toBe(true);
  });

  it("shows a spinner labelled as saving", () => {
    render(
      <ReconcileFieldSaveView
        id={ID}
        label={LABEL}
        save={{ edit: 1, state: "saving" }}
      />,
    );
    expect(screen.getByRole("img", { name: COPY.saving })).toBeDefined();
  });

  it("says the edit was saved", () => {
    render(
      <ReconcileFieldSaveView
        id={ID}
        label={LABEL}
        save={{ edit: 1, state: "saved" }}
      />,
    );
    expect(mark().textContent).toBe(COPY.saved);
  });

  it("says a failed edit was not saved", () => {
    render(
      <ReconcileFieldSaveView
        id={ID}
        label={LABEL}
        save={{ edit: 1, state: "failed" }}
      />,
    );
    expect(mark().textContent).toBe(COPY.failed);
  });

  it("retries a failed edit from a button naming its field", () => {
    const onRetry = vi.fn();
    render(
      <ReconcileFieldSaveView
        id={ID}
        label={LABEL}
        onRetry={onRetry}
        save={{ edit: 1, state: "failed" }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: COPY.retry(LABEL) }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("is empty with no edit", () => {
    render(<ReconcileFieldSaveView id={ID} label={LABEL} />);
    expect(mark().childElementCount).toBe(0);
  });

  it("is not a live region, so the status makes the one announcement", () => {
    render(
      <ReconcileFieldSaveView
        id={ID}
        label={LABEL}
        save={{ edit: 1, state: "saved" }}
      />,
    );
    expect(mark().closest("[role=status],[aria-live]")).toBeNull();
  });
});
