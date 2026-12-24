"use client";

import type { PointerEvent, ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  dragOffset,
  lockDirection,
  settlesOpen,
  type SwipeDirection,
} from "@/components/swipe-reveal/SwipeReveal/swipe-gesture";
import { cn } from "@/lib/utils";

export interface SwipeRevealProps {
  /**
   * The buttons a left swipe reveals, laid out in a row at the right edge.
   * Give each a fixed width: the row slides by exactly their width.
   */
  actions: ReactNode;
  /** The row itself, which slides left to reveal {@link actions}. */
  children: ReactNode;
  className?: string;
  /** The actions are revealed. */
  open?: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Which pointers swipe. `"touch"` (the default) swipes with a finger and
   * shows the actions only on touch screens (`pointer: coarse`), where a
   * mouse has a menu instead. `"any"` lets a mouse or pen swipe too.
   */
  revealOn?: "any" | "touch";
}

interface Gesture {
  direction?: SwipeDirection;
  startOffset: number;
  startX: number;
  startY: number;
}

/**
 * A row that a touch swipe slides left to reveal its actions behind it.
 *
 * By default only touch moves it: a mouse or pen leaves it alone (see
 * {@link SwipeRevealProps.revealOn}). The swipe locks to a
 * direction once the finger has moved a little, so scrolling the page never
 * slides a row. A tap on the open row, or anywhere outside it, closes it,
 * and a tap that ends a swipe never reaches the row's link. The actions stay
 * in the accessibility tree and focus order: focusing one opens the row, so
 * the keyboard and screen readers reach them without a swipe.
 */
export function SwipeReveal({
  actions,
  children,
  className,
  open = false,
  onOpenChange,
  revealOn = "touch",
}: SwipeRevealProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | undefined>(undefined);
  // What the click that follows this touch does instead of reaching the
  // row: nothing after a swipe, and a tap on an open row closes it.
  const clickAction = useRef<"close" | "ignore" | undefined>(undefined);
  const [revealWidth, setRevealWidth] = useState(0);
  const [drag, setDrag] = useState<number | undefined>(undefined);

  const measure = () => {
    const width = actionsRef.current?.offsetWidth ?? 0;
    setRevealWidth(width);
    return width;
  };

  // However it opened (a swipe, focus or its parent), slide by the actions'
  // width as it is now.
  useLayoutEffect(() => {
    if (open) setRevealWidth(actionsRef.current?.offsetWidth ?? 0);
  }, [open]);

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
  }, [open, onOpenChange]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    clickAction.current = undefined;
    if (revealOn === "touch" && event.pointerType !== "touch") return;
    const width = measure();
    if (width === 0) return;
    if (open) clickAction.current = "close";
    gesture.current = {
      startOffset: open ? -width : 0,
      startX: event.clientX,
      startY: event.clientY,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (current === undefined) return;
    const dx = event.clientX - current.startX;
    // A touch pointer is captured by the element it went down on, so the
    // moves keep coming here even when the finger leaves the row.
    current.direction ??= lockDirection(dx, event.clientY - current.startY);
    if (current.direction === "horizontal") {
      setDrag(dragOffset(current.startOffset, dx, revealWidth));
    }
  };

  const endGesture = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    gesture.current = undefined;
    setDrag(undefined);
    if (current?.direction !== "horizontal" || event.type === "pointercancel") {
      return;
    }
    clickAction.current = "ignore";
    onOpenChange(
      settlesOpen(
        dragOffset(
          current.startOffset,
          event.clientX - current.startX,
          revealWidth,
        ),
        revealWidth,
      ),
    );
  };

  const offset = drag ?? (open ? -revealWidth : 0);

  return (
    <div ref={rootRef} className={cn("relative overflow-hidden", className)}>
      <div
        className={cn(
          "relative z-10 touch-pan-y bg-card",
          drag === undefined &&
            "transition-transform duration-200 ease-out motion-reduce:transition-none",
        )}
        data-swipe-content
        style={{ transform: `translateX(${String(offset)}px)` }}
        onClickCapture={(event) => {
          const action = clickAction.current;
          clickAction.current = undefined;
          // A keyboard click (detail 0) always reaches the row.
          if (action === undefined || event.detail === 0) return;
          event.preventDefault();
          event.stopPropagation();
          if (action === "close") onOpenChange(false);
        }}
        onPointerCancel={endGesture}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
      >
        {children}
      </div>
      {/* After the row, so focus reaches them after its link. */}
      <div
        ref={actionsRef}
        className={cn(
          "absolute inset-y-0 right-0 flex",
          revealOn === "touch" && "hidden pointer-coarse:flex",
        )}
        data-swipe-actions
        onClick={() => {
          onOpenChange(false);
        }}
        onFocus={(event) => {
          // Keyboard focus only: focus a dialog hands back after a tap
          // leaves the row as it is.
          if (!event.target.matches(":focus-visible")) return;
          onOpenChange(true);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            onOpenChange(false);
          }
        }}
      >
        {actions}
      </div>
    </div>
  );
}
