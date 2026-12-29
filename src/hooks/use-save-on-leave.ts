"use client";

import { useEffect, useRef } from "react";

/**
 * Saves when what is being edited goes away with focus still in it: its row
 * leaves the page, or the page itself is left. The browser sends no blur
 * then, so a field that saves on blur alone would lose the edit. `save` must
 * do nothing when there is nothing to save.
 */
export function useSaveOnLeave(save: () => void): void {
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  }, [save]);
  useEffect(() => {
    const saveNow = () => {
      latest.current();
    };
    window.addEventListener("pagehide", saveNow);
    return () => {
      window.removeEventListener("pagehide", saveNow);
      saveNow();
    };
  }, []);
}
