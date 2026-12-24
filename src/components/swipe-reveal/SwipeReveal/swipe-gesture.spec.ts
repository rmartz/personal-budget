import { describe, expect, it } from "vitest";

import {
  DIRECTION_LOCK_DISTANCE,
  dragOffset,
  lockDirection,
  settlesOpen,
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
