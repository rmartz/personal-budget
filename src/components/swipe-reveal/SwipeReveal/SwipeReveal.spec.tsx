import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { SwipeReveal } from "@/components/swipe-reveal/SwipeReveal";

const ACTIONS_WIDTH = 160;

// happy-dom lays nothing out, so give the actions their width.
const offsetWidth = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "offsetWidth",
);
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute("data-swipe-actions") ? ACTIONS_WIDTH : 0;
    },
  });
});
afterAll(() => {
  if (offsetWidth) {
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", offsetWidth);
  }
});
afterEach(cleanup);

interface HarnessProps {
  initiallyOpen?: boolean;
  onRowClick?: () => void;
}

function Harness({ initiallyOpen = false, onRowClick }: HarnessProps) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <>
      <SwipeReveal
        actions={<button type="button">Remove</button>}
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

function swipe(dx: number, dy = 0, pointerType = "touch") {
  const row = content();
  fireEvent.pointerDown(row, { clientX: 300, clientY: 40, pointerType });
  fireEvent.pointerMove(row, {
    clientX: 300 + dx,
    clientY: 40 + dy,
    pointerType,
  });
  fireEvent.pointerUp(row, {
    clientX: 300 + dx,
    clientY: 40 + dy,
    pointerType,
  });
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

  it("ignores a mouse by default", () => {
    render(<Harness />);
    swipe(-100, 0, "mouse");
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("closes on a right swipe", () => {
    render(<Harness initiallyOpen />);
    swipe(120);
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("keeps the click that ends a swipe from reaching the row", () => {
    const onRowClick = vi.fn();
    render(<Harness onRowClick={onRowClick} />);
    swipe(-100);
    fireEvent.click(screen.getByText("Row"), { detail: 1 });
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("closes, without opening the row, on a tap on the open row", () => {
    const onRowClick = vi.fn();
    render(<Harness initiallyOpen onRowClick={onRowClick} />);
    swipe(0);
    fireEvent.click(screen.getByText("Row"), { detail: 1 });
    expect([onRowClick.mock.calls.length, content().style.transform]).toEqual([
      0,
      "translateX(0px)",
    ]);
  });

  it("lets a plain tap reach the closed row", () => {
    const onRowClick = vi.fn();
    render(<Harness onRowClick={onRowClick} />);
    swipe(0);
    fireEvent.click(screen.getByText("Row"), { detail: 1 });
    expect(onRowClick).toHaveBeenCalledOnce();
  });

  it("closes on a tap anywhere else", () => {
    render(<Harness initiallyOpen />);
    fireEvent.pointerDown(screen.getByText("Elsewhere"));
    expect(content().style.transform).toBe("translateX(0px)");
  });

  it("closes when one of its actions is used", () => {
    render(<Harness initiallyOpen />);
    fireEvent.click(screen.getByText("Remove"));
    expect(content().style.transform).toBe("translateX(0px)");
  });
});
