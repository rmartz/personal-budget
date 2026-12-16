import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { RECONCILE_FIELD_SAVE_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileFieldSaveView.copy";

afterEach(cleanup);

const ID = "checking-save";

function mark() {
  const element = document.getElementById(ID);
  if (element === null) throw new Error("mark not rendered");
  return element;
}

describe("ReconcileFieldSaveView", () => {
  it("shows a spinner labelled as saving", () => {
    render(
      <ReconcileFieldSaveView id={ID} save={{ edit: 1, state: "saving" }} />,
    );
    expect(screen.getByRole("img", { name: COPY.saving })).toBeDefined();
  });

  it("says the edit was saved", () => {
    render(
      <ReconcileFieldSaveView id={ID} save={{ edit: 1, state: "saved" }} />,
    );
    expect(mark().textContent).toBe(COPY.saved);
  });

  it("shows an error mark labelled as not saved", () => {
    render(
      <ReconcileFieldSaveView id={ID} save={{ edit: 1, state: "failed" }} />,
    );
    expect(screen.getByRole("img", { name: COPY.failed })).toBeDefined();
  });

  it("is empty with no edit", () => {
    render(<ReconcileFieldSaveView id={ID} />);
    expect(mark().childElementCount).toBe(0);
  });

  it("is not a live region, so the status line makes the one announcement", () => {
    render(
      <ReconcileFieldSaveView id={ID} save={{ edit: 1, state: "saved" }} />,
    );
    expect(mark().closest("[role=status],[aria-live]")).toBeNull();
  });
});
