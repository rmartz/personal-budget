import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AllocationRow,
  type AllocationRowProps,
} from "@/components/investments/AllocationRow";
import { TARGET_ALLOCATION_COPY } from "@/components/investments/copy";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { makeInvestmentAccount } from "@/lib/reconciliation/fixtures";

afterEach(cleanup);

const bonds = makeInvestmentAccount({
  id: "bonds",
  name: "Bonds",
  targetPercent: 40,
});

function renderRow(overrides: Partial<AllocationRowProps> = {}) {
  return render(
    <AllocationRow
      account={bonds}
      month={undefined}
      onDelete={vi.fn()}
      onEdit={vi.fn()}
      onUpdateValue={vi.fn()}
      share={undefined}
      swipe={{ onOpenChange: vi.fn(), open: false }}
      targetShare={40}
      {...overrides}
    />,
  );
}

function bar(label: string) {
  return screen.getByRole("progressbar", { name: label });
}

describe("AllocationRow — targets only", () => {
  it("charts the target", () => {
    renderRow();
    expect(
      bar(TARGET_ALLOCATION_COPY.barLabel("Bonds")).getAttribute(
        "aria-valuenow",
      ),
    ).toBe("40");
  });

  it("has no current-share bar", () => {
    renderRow();
    expect(
      screen.queryByRole("progressbar", {
        name: TARGET_ALLOCATION_COPY.currentBarLabel("Bonds"),
      }),
    ).toBeNull();
  });
});

describe("AllocationRow — with a current share", () => {
  const share = { deviation: -7.5, percent: 32.5 };

  it("charts the current share", () => {
    renderRow({ month: "October 2026", share });
    expect(
      bar(TARGET_ALLOCATION_COPY.currentBarLabel("Bonds")).getAttribute(
        "aria-valuenow",
      ),
    ).toBe("32.5");
  });

  it("labels the target", () => {
    renderRow({ month: "October 2026", share });
    expect(
      screen.getByText(TARGET_ALLOCATION_COPY.targetLabel(40)),
    ).toBeDefined();
  });

  it("marks the target on the bar", () => {
    renderRow({ month: "October 2026", share });
    expect(screen.getByTestId("bar-marker").style.left).toBe("40%");
  });

  it("compares the share with the target", () => {
    renderRow({ compareWithTarget: true, month: "October 2026", share });
    expect(
      screen.getByText(TARGET_ALLOCATION_COPY.current(32.5, -7.5)),
    ).toBeDefined();
  });

  it("shows the share alone when it can't be compared", () => {
    renderRow({ month: "October 2026", share });
    expect(
      screen.getByText(TARGET_ALLOCATION_COPY.currentOnly(32.5)),
    ).toBeDefined();
  });
});

describe("AllocationRow — no balance that month", () => {
  it("says no balance was saved", () => {
    renderRow({ month: "October 2026" });
    expect(
      screen.getByText(TARGET_ALLOCATION_COPY.noBalance("October 2026")),
    ).toBeDefined();
  });

  it("draws an empty bar with the target marked", () => {
    renderRow({ month: "October 2026" });
    expect(
      bar(TARGET_ALLOCATION_COPY.currentBarLabel("Bonds")).getAttribute(
        "aria-valuenow",
      ),
    ).toBe("0");
  });
});

describe("AllocationRow — actions", () => {
  it("offers to update a value already recorded this month", () => {
    renderRow({ isValueRecorded: true });
    expect(
      screen.getByLabelText(
        TARGET_ALLOCATION_COPY.valueActionLabel({
          isRecorded: true,
          name: "Bonds",
        }),
      ).textContent,
    ).toBe(TARGET_ALLOCATION_COPY.valueActionButton({ isRecorded: true }));
  });

  it("opens the holding's value for this month", () => {
    const onUpdateValue = vi.fn();
    renderRow({ canUpdateValue: true, onUpdateValue });
    fireEvent.click(
      screen.getByLabelText(
        TARGET_ALLOCATION_COPY.valueActionLabel({
          isRecorded: false,
          name: "Bonds",
        }),
      ),
    );
    expect(onUpdateValue).toHaveBeenCalledWith(bonds);
  });

  it("disables Update value until this month's values are loaded", () => {
    renderRow();
    expect(
      screen
        .getByLabelText(
          TARGET_ALLOCATION_COPY.valueActionLabel({
            isRecorded: false,
            name: "Bonds",
          }),
        )
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("edits the holding", () => {
    const onEdit = vi.fn();
    renderRow({ onEdit });
    fireEvent.click(
      screen.getByLabelText(TARGET_ALLOCATION_COPY.editLabel("Bonds")),
    );
    expect(onEdit).toHaveBeenCalledWith(bonds);
  });
});

describe("AllocationRow — scaled target", () => {
  it("charts the target's share of all the targets", () => {
    renderRow({ targetShare: 33.333 });
    expect(
      bar(TARGET_ALLOCATION_COPY.barLabel("Bonds")).getAttribute(
        "aria-valuenow",
      ),
    ).toBe("33.333");
  });

  it("shows the share with the target set", () => {
    renderRow({ month: "November 2026", targetShare: 33.333 });
    expect(
      screen.getByText(
        TARGET_ALLOCATION_COPY.scaledTarget(
          TARGET_ALLOCATION_COPY.targetLabel(33.3),
          40,
        ),
      ),
    ).toBeDefined();
  });
});

describe("AllocationRow — opening the holding", () => {
  it("stretches the holding's link over the whole row", () => {
    renderRow();
    expect(screen.getByRole("link", { name: "Bonds" }).className).toContain(
      "after:inset-0",
    );
  });

  it("shows a chevron, so the row reads as opening the holding", () => {
    const { container } = renderRow();
    expect(container.querySelector("[data-row-chevron]")).not.toBeNull();
  });
});

describe("AllocationRow — row actions on touch screens", () => {
  it("hides Edit and Delete on touch screens, which swipe instead", () => {
    renderRow();
    expect(
      screen.getByRole("button", {
        name: TARGET_ALLOCATION_COPY.editLabel("Bonds"),
      }).className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
    expect(
      screen.getByRole("button", {
        name: TARGET_ALLOCATION_COPY.deleteLabel("Bonds"),
      }).className,
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("keeps Update value on the row", () => {
    renderRow();
    expect(
      screen.getByRole("button", {
        name: TARGET_ALLOCATION_COPY.valueActionLabel({
          isRecorded: false,
          name: "Bonds",
        }),
      }).className,
    ).not.toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("edits the holding from the swipe's Edit", () => {
    const onEdit = vi.fn();
    renderRow({ onEdit });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(onEdit).toHaveBeenCalledWith(bonds);
  });

  it("deletes the holding from the swipe's Delete", () => {
    const onDelete = vi.fn();
    renderRow({ onDelete });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDelete).toHaveBeenCalledWith(bonds);
  });
});
