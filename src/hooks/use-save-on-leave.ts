"use client";

import { useEffect, useRef } from "react";

/**
 * Saves when what is being edited goes away with focus still in it: the page
 * is left, or `shown` (such as its month) changes, as the browser's Back can
 * do. The browser sends no blur then, so a field that saves on blur alone
 * would lose the edit. A save begun as the browser closes the page may not
 * finish, so warn before leaving too (`useWarnBeforeLeaving`). `save` must do
 * nothing when nothing is unsaved.
 */
export function useSaveOnLeave(save: () => void, shown: string): void {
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
  }, [shown]);
}
