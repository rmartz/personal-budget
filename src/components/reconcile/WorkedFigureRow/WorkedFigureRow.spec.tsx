import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { WorkedFigureRow } from "@/components/reconcile/WorkedFigureRow/WorkedFigureRow";
import { WORKED_FIGURE_ROW_COPY as COPY } from "@/components/reconcile/WorkedFigureRow/WorkedFigureRow.copy";

afterEach(cleanup);

function renderRow(subtracted: boolean) {
  const { container } = render(
    <dl>
      <WorkedFigureRow
        label="Expenses"
        subtracted={subtracted}
        value="$3,485.00"
      />
    </dl>,
  );
  return container;
}

describe("WorkedFigureRow", () => {
  it("shows the amount as given", () => {
    expect(renderRow(true).querySelector("dd")?.textContent).toBe("$3,485.00");
  });

  it("marks a subtracted row with a minus before its label, read out as a word", () => {
    expect(
      Array.from(renderRow(true).querySelectorAll("dt [data-operator]")).map(
        (marker) => marker.textContent.trim(),
      ),
    ).toEqual(["−", COPY.subtracted]);
  });

  it("hides the minus itself from screen readers", () => {
    expect(
      renderRow(true)
        .querySelector("dt [aria-hidden='true']")
        ?.hasAttribute("data-operator"),
    ).toBe(true);
  });

  it("leaves a row that isn't subtracted unmarked", () => {
    expect(renderRow(false).querySelector("[data-operator]")).toBeNull();
  });
});
