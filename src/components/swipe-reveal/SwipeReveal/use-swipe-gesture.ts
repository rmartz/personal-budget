"use client";

import type { MouseEvent, PointerEvent, RefObject } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  dragOffset,
  lockDirection,
  settlesOpen,
  type SwipeDirection,
} from "@/components/swipe-reveal/SwipeReveal/swipe-gesture";

const NO_SWIPE_ATTRIBUTE = "data-no-swipe";

/**
 * Spread on an element (a drag handle) whose drags never swipe its row: a
 * pointer that goes down inside it doesn't start a swipe.
 */
export const NO_SWIPE_PROPS = { [NO_SWIPE_ATTRIBUTE]: "" } as const;

export interface SwipeGestureOptions {
  /** The actions are revealed. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The revealed actions, whose width is how far the row slides. While they
   * aren't displayed (`offsetWidth` 0, as with a mouse) the row doesn't
   * swipe.
   */
  actionsRef: RefObject<HTMLElement | null>;
  /** The whole row: a tap outside it closes it. */
  rootRef: RefObject<HTMLElement | null>;
}

/** The handlers to put on the element the finger drags. */
export interface SwipeGestureHandlers {
  onClickCapture: (event: MouseEvent) => void;
  onPointerCancel: (event: PointerEvent) => void;
  onPointerDown: (event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerUp: (event: PointerEvent) => void;
}

export interface SwipeGestureState {
  /** A finger is dragging the row: it follows without easing. */
  dragging: boolean;
  handlers: SwipeGestureHandlers;
  /** How far left the row sits now, in pixels: 0 closed, negative open. */
  offset: number;
  /** How far the row slides to open: the actions' width. */
  revealWidth: number;
}

interface Gesture {
  direction?: SwipeDirection;
  pointerId: number;
  revealWidth: number;
  startOffset: number;
  startX: number;
  startY: number;
}

/**
 * The swipe that slides a row left to reveal its actions, for `SwipeReveal`
 * and `SwipeRevealRow`: they differ in how the row is drawn, never in how it
 * moves.
 *
 * The swipe locks to a direction once the finger has moved a little, so
 * scrolling the page never slides a row, and it follows one finger at a
 * time. A tap on the open row, or anywhere outside it, closes it, and the tap
 * that ends a swipe never reaches the row's link.
 */
/**
 * Whether an event comes from inside the row's own DOM. React also bubbles
 * the events of a portal (a dialog or menu the row renders) through the
 * row, and those are never a swipe or a tap on the row.
 */
function isInRow(event: { currentTarget: Element; target: EventTarget }) {
  return (
    event.target instanceof Node && event.currentTarget.contains(event.target)
  );
}

export function useSwipeGesture({
  open,
  onOpenChange,
  actionsRef,
  rootRef,
}: SwipeGestureOptions): SwipeGestureState {
  const gesture = useRef<Gesture | undefined>(undefined);
  // What the click that follows this touch does instead of reaching the
  // row: nothing after a swipe, and a tap on an open row closes it.
  const clickAction = useRef<"close" | "ignore" | undefined>(undefined);
  const [revealWidth, setRevealWidth] = useState(0);
  const [drag, setDrag] = useState<number | undefined>(undefined);

  // However it opened (a swipe or its parent), slide by the actions' width
  // as it is now.
  useLayoutEffect(() => {
    if (open) setRevealWidth(actionsRef.current?.offsetWidth ?? 0);
  }, [open, actionsRef]);

  // A tap anywhere outside the open row closes it.
  useEffect(() => {
    if (!open) return;
    const closeOnOutsideTap = (event: globalThis.PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        onOpenChange(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideTap, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideTap, true);
    };
  }, [open, onOpenChange, rootRef]);

  const onPointerDown = (event: PointerEvent) => {
    // A second finger joins nothing: the first one's swipe goes on. The
    // same pointer pressing again (a mouse released outside the row) starts
    // afresh.
    if (
      gesture.current !== undefined &&
      gesture.current.pointerId !== event.pointerId
    ) {
      return;
    }
    clickAction.current = undefined;
    if (!isInRow(event)) return;
    // A tap on one of the actions is for the action, and a drag handle's
    // drag for the handle.
    if (
      event.target instanceof Element &&
      (actionsRef.current?.contains(event.target) === true ||
        event.target.closest(`[${NO_SWIPE_ATTRIBUTE}]`) !== null)
    ) {
      return;
    }
    // Zero while the actions aren't displayed, as with a mouse.
    const width = actionsRef.current?.offsetWidth ?? 0;
    if (width === 0) return;
    setRevealWidth(width);
    if (open) clickAction.current = "close";
    gesture.current = {
      pointerId: event.pointerId,
      revealWidth: width,
      startOffset: open ? -width : 0,
      startX: event.clientX,
      startY: event.clientY,
    };
  };

  const onPointerMove = (event: PointerEvent) => {
    const current = gesture.current;
    if (current?.pointerId !== event.pointerId) return;
    const dx = event.clientX - current.startX;
    // A touch pointer is captured by the element it went down on, so the
    // moves keep coming here even when the finger leaves the row.
    current.direction ??= lockDirection(dx, event.clientY - current.startY);
    if (current.direction === "horizontal") {
      setDrag(dragOffset(current.startOffset, dx, current.revealWidth));
    }
  };

  const endGesture = (event: PointerEvent) => {
    const current = gesture.current;
    if (current?.pointerId !== event.pointerId) return;
    gesture.current = undefined;
    setDrag(undefined);
    if (current.direction !== "horizontal" || event.type === "pointercancel") {
      return;
    }
    clickAction.current = "ignore";
    const offset = dragOffset(
      current.startOffset,
      event.clientX - current.startX,
      current.revealWidth,
    );
    onOpenChange(settlesOpen(offset, current.revealWidth));
  };

  const onClickCapture = (event: MouseEvent) => {
    if (!isInRow(event)) return;
    const action = clickAction.current;
    clickAction.current = undefined;
    // A keyboard click (detail 0) always reaches the row.
    if (action === undefined || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (action === "close") onOpenChange(false);
  };

  return {
    dragging: drag !== undefined,
    handlers: {
      onClickCapture,
      onPointerCancel: endGesture,
      onPointerDown,
      onPointerMove,
      onPointerUp: endGesture,
    },
    offset: drag ?? (open ? -revealWidth : 0),
    revealWidth,
  };
}
