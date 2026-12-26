import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NO_SWIPE_PROPS } from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";
import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";

/** The harness row's one action. */
const REMOVE = "Remove";

stubSwipeActionsWidth(160);
afterEach(cleanup);

interface HarnessProps {
  initiallyOpen?: boolean;
  onRemove?: () => void;
  onRowClick?: () => void;
  onPortalClick?: () => void;
}

function Harness({
  initiallyOpen = false,
  onRemove = vi.fn(),
  onRowClick,
  onPortalClick,
}: HarnessProps) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <table>
      <tbody>
        <SwipeRevealRow
          actions={[{ label: REMOVE, onSelect: onRemove }]}
          open={open}
          onOpenChange={setOpen}
          onClick={onRowClick}
        >
          <td>Row</td>
          <td>
            <button type="button" {...NO_SWIPE_PROPS}>
              Handle
            </button>
            {/* As a row's dialog renders: React bubbles its events here. */}
            {createPortal(
              <button type="button" onClick={onPortalClick}>
                In a dialog
              </button>,
              document.body,
            )}
          </td>
        </SwipeRevealRow>
      </tbody>
    </table>
  );
}

function row() {
  const element = document.querySelector<HTMLElement>("[data-swipe-row]");
  if (element === null) throw new Error("No swipe row");
  return element;
}

const at = (x: number, y = 40) => ({
  clientX: x,
  clientY: y,
  pointerId: 1,
  pointerType: "touch",
});

function swipe(target: Element, dx: number) {
  fireEvent.pointerDown(target, at(300));
  fireEvent.pointerMove(target, at(300 + dx));
  fireEvent.pointerUp(target, at(300 + dx));
}

const offsetOf = (element: HTMLElement) =>
  element.style.getPropertyValue("--swipe-offset");

describe("SwipeRevealRow", () => {
  it("slides its cells by the actions' width on a left swipe", () => {
    render(<Harness />);
    swipe(screen.getByText("Row"), -120);
    expect(offsetOf(row())).toBe("-160px");
  });

  it("stays closed after a short swipe", () => {
    render(<Harness />);
    swipe(screen.getByText("Row"), -40);
    expect(offsetOf(row())).toBe("0px");
  });

  it("doesn't swipe from a drag handle", () => {
    render(<Harness />);
    swipe(screen.getByText("Handle"), -120);
    expect(offsetOf(row())).toBe("0px");
  });

  it("adds its actions in a cell of its own at the row's end", () => {
    render(<Harness />);
    const cells = row().querySelectorAll(":scope > td");
    expect(
      cells[cells.length - 1]?.hasAttribute("data-swipe-actions-cell"),
    ).toBe(true);
  });

  it("hides its actions from screen readers, which use the row's controls", () => {
    render(<Harness />);
    expect(
      document
        .querySelector("[data-swipe-actions-cell]")
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("shows only the part of the actions the cells have slid away from", () => {
    render(<Harness initiallyOpen />);
    const actions = document.querySelector<HTMLElement>("[data-swipe-actions]");
    expect(actions?.style.clipPath).toBe("inset(0 0 0 0px)");
  });

  it("keeps the closed row's actions invisible", () => {
    render(<Harness />);
    expect(document.querySelector("[data-swipe-actions]")?.className).toContain(
      "invisible",
    );
  });

  it("runs an action when it is tapped, and closes", () => {
    const onRemove = vi.fn();
    render(<Harness initiallyOpen onRemove={onRemove} />);
    // The tap's pointer goes down inside the row, as the actions are its.
    const action = getSwipeAction(REMOVE);
    fireEvent.pointerDown(action, at(300));
    fireEvent.pointerUp(action, at(300));
    fireEvent.click(action, { detail: 1 });
    expect(onRemove).toHaveBeenCalledOnce();
    expect(offsetOf(row())).toBe("0px");
  });

  it("keeps the click that ends a swipe from reaching the row", () => {
    const onRowClick = vi.fn();
    render(<Harness onRowClick={onRowClick} />);
    swipe(screen.getByText("Row"), -120);
    fireEvent.click(screen.getByText("Row"), { detail: 1 });
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("lets a plain tap reach the closed row", () => {
    const onRowClick = vi.fn();
    render(<Harness onRowClick={onRowClick} />);
    fireEvent.click(screen.getByText("Row"), { detail: 1 });
    expect(onRowClick).toHaveBeenCalledOnce();
  });

  it("ignores a sideways drag in a dialog the row renders", () => {
    render(<Harness />);
    swipe(screen.getByText("In a dialog"), -120);
    expect(offsetOf(row())).toBe("0px");
  });

  it("lets a tap through to a dialog the row renders while it is open", () => {
    const onPortalClick = vi.fn();
    render(<Harness initiallyOpen onPortalClick={onPortalClick} />);
    const button = screen.getByText("In a dialog");
    fireEvent.pointerDown(button, at(100));
    fireEvent.pointerUp(button, at(100));
    fireEvent.click(button, { detail: 1 });
    expect(onPortalClick).toHaveBeenCalledOnce();
  });

  it("scrolls a table wider than its box before it slides a row", () => {
    render(
      <div style={{ overflowX: "auto" }} data-testid="box">
        <Harness />
      </div>,
    );
    const box = screen.getByTestId("box");
    Object.defineProperty(box, "scrollWidth", { value: 400 });
    Object.defineProperty(box, "clientWidth", { value: 300 });
    swipe(screen.getByText("Row"), -60);
    expect(box.scrollLeft).toBe(60);
    expect(offsetOf(row())).toBe("0px");
  });

  it("never opens the row by overshooting its box's end", () => {
    render(
      <div style={{ overflowX: "auto" }} data-testid="box">
        <Harness />
      </div>,
    );
    const box = screen.getByTestId("box");
    Object.defineProperty(box, "scrollWidth", { value: 400 });
    Object.defineProperty(box, "clientWidth", { value: 300 });
    box.scrollLeft = 10;
    swipe(screen.getByText("Row"), -200);
    expect(box.scrollLeft).toBe(100);
    expect(offsetOf(row())).toBe("0px");
  });

  it("slides the row once its box is scrolled to the end", () => {
    render(
      <div style={{ overflowX: "auto" }} data-testid="box">
        <Harness />
      </div>,
    );
    const box = screen.getByTestId("box");
    Object.defineProperty(box, "scrollWidth", { value: 400 });
    Object.defineProperty(box, "clientWidth", { value: 300 });
    box.scrollLeft = 100;
    swipe(screen.getByText("Row"), -120);
    expect(offsetOf(row())).toBe("-160px");
  });

  it("leaves sideways drags and pinches to the browser on a row with no actions", () => {
    render(
      <table>
        <tbody>
          <SwipeRevealRow
            actions={[]}
            open={false}
            onOpenChange={vi.fn()}
            data-testid="row"
          >
            <td>Read-only</td>
          </SwipeRevealRow>
        </tbody>
      </table>,
    );
    expect(screen.getByTestId("row").className).not.toContain("touch-pan-y");
  });

  it("still lets a pinch zoom on a row that swipes", () => {
    render(<Harness />);
    expect(row().className).toContain("touch-pinch-zoom");
  });

  it("closes an open row when its drag handle is pressed", () => {
    render(<Harness initiallyOpen />);
    fireEvent.pointerDown(screen.getByText("Handle"), {
      pointerId: 3,
      pointerType: "touch",
    });
    expect(offsetOf(row())).toBe("0px");
  });

  it("closes when its actions go away while it is open", () => {
    interface SavingProps {
      saving: boolean;
    }
    function Saving({ saving }: SavingProps) {
      const [open, setOpen] = useState(true);
      return (
        <table>
          <tbody>
            <SwipeRevealRow
              actions={saving ? [] : [{ label: REMOVE, onSelect: vi.fn() }]}
              open={open}
              onOpenChange={setOpen}
            >
              <td>Holding</td>
            </SwipeRevealRow>
          </tbody>
        </table>
      );
    }
    const { rerender } = render(<Saving saving={false} />);
    expect(offsetOf(row())).toBe("-160px");
    rerender(<Saving saving />);
    expect(offsetOf(row())).toBe("0px");
    rerender(<Saving saving={false} />);
    expect(offsetOf(row())).toBe("0px");
  });
});
