import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SwipeReveal } from "@/components/swipe-reveal/SwipeReveal";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";

stubSwipeActionsWidth(160);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

interface HarnessProps {
  initiallyOpen?: boolean;
  onRemove?: () => void;
  onRowClick?: () => void;
}

function Harness({
  initiallyOpen = false,
  onRemove = vi.fn(),
  onRowClick,
}: HarnessProps) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <>
      <SwipeReveal
        actions={[{ label: "Remove", onSelect: onRemove }]}
        open={open}
        onOpenChange={setOpen}
      >
        <button type="button" onClick={onRowClick}>
          Row
        </button>
      </SwipeReveal>
      <p>Elsewhere</p>
    </>
  );
}

function content() {
  const element = document.querySelector<HTMLElement>("[data-swipe-content]");
  if (element === null) throw new Error("No swipe content");
  return element;
}

const at = (x: number, y = 40, pointerId = 1) => ({
  clientX: x,
  clientY: y,
  pointerId,
  pointerType: "touch",
});

function swipe(dx: number, dy = 0) {
  const row = content();
  fireEvent.pointerDown(row, at(300));
  fireEvent.pointerMove(row, at(300 + dx, 40 + dy));
  fireEvent.pointerUp(row, at(300 + dx, 40 + dy));
}

function actionsClass() {
  return (
    document.querySelector("[data-swipe-actions]")?.getAttribute("class") ?? ""
  );
}

function tapRow() {
  swipe(0);
  fireEvent.click(screen.getByText("Row"), { detail: 1 });
}

describe("SwipeReveal", () => {
  it("opens on a left swipe past half the actions", () => {
    render(<Harness />);
    swipe(-100);
    expect(content().style.transform).toBe("translateX(-160px)");
  });

  it("springs back from a short swipe", () => {
    render(<Harness />);
    swipe(-60);
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("ignores a mostly vertical move", () => {
    render(<Harness />);
    swipe(-100, 140);
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("doesn't swipe while its actions aren't displayed, as with a mouse", () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(0);
    render(<Harness />);
    swipe(-100);
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("closes on a right swipe", () => {
    render(<Harness initiallyOpen />);
    swipe(120);
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("leaves the row where it was when the browser cancels the touch", () => {
    render(<Harness />);
    const row = content();
    fireEvent.pointerDown(row, at(300));
    fireEvent.pointerMove(row, at(180));
    fireEvent.pointerCancel(row, at(180));
    expect(row.style.transform).toBe("translateX(0px)");
  });

  it("follows the first finger when a second one touches the row", () => {
    render(<Harness />);
    const row = content();
    fireEvent.pointerDown(row, at(300, 40, 1));
    fireEvent.pointerDown(row, at(100, 40, 2));
    fireEvent.pointerMove(row, at(180, 40, 1));
    fireEvent.pointerUp(row, at(100, 40, 2));
    fireEvent.pointerUp(row, at(180, 40, 1));
    expect(row.style.transform).toBe("translateX(-160px)");
  });

  it("starts afresh when the same pointer presses again", () => {
    render(<Harness />);
    const row = content();
    fireEvent.pointerDown(row, at(300));
    fireEvent.pointerDown(row, at(300));
    fireEvent.pointerMove(row, at(180));
    fireEvent.pointerUp(row, at(180));
    expect(row.style.transform).toBe("translateX(-160px)");
  });

  it("keeps the click that ends a swipe from reaching the row", () => {
    const onRowClick = vi.fn();
    render(<Harness onRowClick={onRowClick} />);
    swipe(-100);
    fireEvent.click(screen.getByText("Row"), { detail: 1 });
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("lets a keyboard click through after a swipe", () => {
    const onRowClick = vi.fn();
    render(<Harness onRowClick={onRowClick} />);
    swipe(-100);
    fireEvent.click(screen.getByText("Row"), { detail: 0 });
    expect(onRowClick).toHaveBeenCalledOnce();
  });

  it("doesn't open the row on a tap while it is open", () => {
    const onRowClick = vi.fn();
    render(<Harness initiallyOpen onRowClick={onRowClick} />);
    tapRow();
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("closes on a tap on the open row", () => {
    render(<Harness initiallyOpen />);
    tapRow();
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("lets a plain tap reach the closed row", () => {
    const onRowClick = vi.fn();
    render(<Harness onRowClick={onRowClick} />);
    tapRow();
    expect(onRowClick).toHaveBeenCalledOnce();
  });

  it("closes on a tap anywhere else", () => {
    render(<Harness initiallyOpen />);
    fireEvent.pointerDown(screen.getByText("Elsewhere"));
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("runs an action when it is tapped", () => {
    const onRemove = vi.fn();
    render(<Harness initiallyOpen onRemove={onRemove} />);
    fireEvent.click(screen.getByText("Remove"));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("closes when one of its actions is used", () => {
    render(<Harness initiallyOpen />);
    fireEvent.click(screen.getByText("Remove"));
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("keeps its actions out of the tab order", () => {
    render(<Harness />);
    expect(screen.getByText("Remove").tabIndex).toBe(-1);
  });

  it("hides its actions from screen readers, which use the row's menu", () => {
    render(<Harness />);
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
  });

  it("keeps a closed row's actions invisible, so no edge of them shows", () => {
    render(<Harness />);
    expect(actionsClass()).toContain("invisible");
  });

  it("shows its actions while the row is dragged", () => {
    render(<Harness />);
    const row = content();
    fireEvent.pointerDown(row, at(300));
    fireEvent.pointerMove(row, at(260));
    expect(actionsClass()).not.toContain("invisible");
  });

  it("shows its actions while the row is open", () => {
    render(<Harness initiallyOpen />);
    expect(actionsClass()).not.toContain("invisible");
  });
});
