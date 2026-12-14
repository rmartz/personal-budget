"use client";

import { useEffect } from "react";

/**
 * Browsers step a focused number input when the user scrolls over it, but not
 * a read-only one. So make it read-only just while the browser handles the
 * scroll: the page still scrolls, and the input keeps its focus and its value.
 */
function keepValueWhileScrolling({ target }: WheelEvent) {
  if (
    !(target instanceof HTMLInputElement) ||
    target.type !== "number" ||
    target.readOnly
  ) {
    return;
  }
  target.readOnly = true;
  setTimeout(() => {
    target.readOnly = false;
  });
}

/** Covers every number input in the app, including those in dialogs. */
export function NumberInputScrollGuard() {
  useEffect(() => {
    document.addEventListener("wheel", keepValueWhileScrolling, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener("wheel", keepValueWhileScrolling, {
        capture: true,
      });
    };
  }, []);

  return null;
}
