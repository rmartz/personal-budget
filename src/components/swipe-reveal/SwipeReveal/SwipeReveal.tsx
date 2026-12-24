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

/** One button a swipe reveals. */
export interface SwipeRevealAction {
  label: string;
  onSelect: () => void;
  /** `"destructive"` for an action such as Delete. */
  tone?: "destructive" | "neutral";
}

export interface SwipeRevealProps {
  /** The buttons a left swipe reveals at the row's right edge, in order. */
  actions: readonly SwipeRevealAction[];
  /** The row itself, which slides left to reveal {@link actions}. */
  children: ReactNode;
  className?: string;
  /** The actions are revealed. */
  open?: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Where the row swipes. `"touch"` (the default): on touch screens
   * (`pointer: coarse`) only, where the row's own menu should be hidden
   * with {@link HIDDEN_ON_TOUCH_SCREENS}. `"any"`: everywhere, for stories.
   */
  revealOn?: "any" | "touch";
}

/**
 * Classes that hide a row's own actions menu on touch screens, where the
 * swipe replaces it, while keeping it in the tab order and the
 * accessibility tree: it shows again on keyboard focus, and while its menu
 * is open, which a menu needs to anchor to. Swiping can't be discovered or
 * done with a keyboard or screen reader, so the menu stays their way to the
 * actions.
 */
export const HIDDEN_ON_TOUCH_SCREENS =
  // Scoped rather than undone with `not-sr-only`, which would reset the
  // button's own size and position when it shows.
  "pointer-coarse:not-focus-visible:not-data-popup-open:sr-only";

interface Gesture {
  direction?: SwipeDirection;
  pointerId: number;
  revealWidth: number;
  startOffset: number;
  startX: number;
  startY: number;
}

/**
 * A row that a swipe slides left to reveal full-height action buttons
 * behind it.
 *
 * It swipes only where its actions are displayed (see
 * {@link SwipeRevealProps.revealOn}), with any pointer there. The swipe
 * locks to a direction once the finger has moved a little, so scrolling the
 * page never slides a row, and it follows one finger at a time. A tap on the
 * open row, or anywhere outside it, closes it, and the tap that ends a swipe
 * never reaches the row's link. The actions are a pointer shortcut, hidden
 * from the tab order and screen readers: keep the same actions in a menu
 * the row hides with {@link HIDDEN_ON_TOUCH_SCREENS}. Left-to-right only.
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

  // However it opened (a swipe or its parent), slide by the actions' width
  // as it is now.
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

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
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

  const endGesture = (event: PointerEvent<HTMLDivElement>) => {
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

  const offset = drag ?? (open ? -revealWidth : 0);

  return (
    // `isolate` keeps the row's stacking inside it, under the page's menus.
    <div
      ref={rootRef}
      className={cn("relative isolate overflow-hidden", className)}
    >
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
      <div
        ref={actionsRef}
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 right-0 flex transition-[visibility] motion-reduce:transition-none",
          revealOn === "touch" && "hidden pointer-coarse:flex",
          // A closed row's actions are invisible, or their colour shows as a
          // hairline at the row's anti-aliased edges. They stay laid out, so
          // a swipe can measure them, and stay visible while the row slides
          // shut.
          !open && drag === undefined && "invisible delay-200",
        )}
        data-swipe-actions
      >
        {actions.map(({ label, onSelect, tone = "neutral" }) => (
          <button
            key={label}
            type="button"
            tabIndex={-1}
            className={cn(
              "flex w-20 items-center justify-center text-sm font-medium",
              tone === "destructive"
                ? "bg-destructive text-white"
                : "bg-muted text-foreground",
            )}
            onClick={() => {
              onOpenChange(false);
              onSelect();
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
