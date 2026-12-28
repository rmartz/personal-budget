import { describe, expect, it } from "vitest";

import {
  DIRECTION_LOCK_DISTANCE,
  dragOffset,
  lockDirection,
  settlesOpen,
  splitDrag,
} from "@/components/swipe-reveal/SwipeReveal/swipe-gesture";

describe("lockDirection", () => {
  it("waits while the finger is within the lock distance", () => {
    expect(lockDirection(DIRECTION_LOCK_DISTANCE - 1, -3)).toBeUndefined();
  });

  it("locks horizontal for a move mostly across the row", () => {
    expect(lockDirection(-30, 12)).toBe("horizontal");
  });

  it("locks vertical for a move mostly along the page", () => {
    expect(lockDirection(-12, 30)).toBe("vertical");
  });

  it("treats an exact diagonal as a scroll", () => {
    expect(lockDirection(-20, 20)).toBe("vertical");
  });
});

describe("dragOffset", () => {
  it("follows the finger from a closed row", () => {
    expect(dragOffset(0, -45, 160)).toBe(-45);
  });

  it("follows the finger back from an open row", () => {
    expect(dragOffset(-160, 60, 160)).toBe(-100);
  });

  it("stops at the actions' width", () => {
    expect(dragOffset(0, -300, 160)).toBe(-160);
  });

  it("never slides the row right of its resting place", () => {
    expect(dragOffset(0, 40, 160)).toBe(0);
  });
});

describe("settlesOpen", () => {
  it("opens past half the actions' width", () => {
    expect(settlesOpen(-81, 160)).toBe(true);
  });

  it("closes short of half the actions' width", () => {
    expect(settlesOpen(-79, 160)).toBe(false);
  });

  it("never opens a row with no actions to show", () => {
    expect(settlesOpen(-10, 0)).toBe(false);
  });
});

describe("splitDrag", () => {
  it("slides the whole of a left drag with no box to scroll", () => {
    expect(splitDrag(-120, 0, 0)).toEqual({ scrollLeft: 0, slideDx: -120 });
  });

  it("scrolls the box first, while it can scroll", () => {
    expect(splitDrag(-50, 10, 100)).toEqual({ scrollLeft: 60, slideDx: 0 });
  });

  it("only scrolls on a drag that starts short of the box's end", () => {
    expect(splitDrag(-200, 10, 100)).toEqual({ scrollLeft: 100, slideDx: 0 });
  });

  it("slides the row on a left drag that starts at the box's end", () => {
    expect(splitDrag(-30, 100, 100)).toEqual({ scrollLeft: 100, slideDx: -30 });
  });

  it("slides the row from a box a fraction of a pixel short of its end", () => {
    expect(splitDrag(-30, 99.5, 100)).toEqual({
      scrollLeft: 100,
      slideDx: -29.5,
    });
  });

  it("only scrolls from a box more than a pixel short of its end", () => {
    expect(splitDrag(-30, 98.9, 100)).toEqual({ scrollLeft: 100, slideDx: 0 });
  });

  it("scrolls back on a right drag that starts at the box's end", () => {
    expect(splitDrag(40, 100, 100)).toEqual({ scrollLeft: 60, slideDx: 0 });
  });

  it("scrolls back on a right drag, and never slides the row right", () => {
    expect(splitDrag(80, 50, 100)).toEqual({ scrollLeft: 0, slideDx: 0 });
  });
});
