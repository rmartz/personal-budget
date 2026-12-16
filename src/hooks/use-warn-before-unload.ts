"use client";

import { useEffect } from "react";

/**
 * While `warn` is true, leaving or reloading the page asks the browser to
 * show its own "leave site?" prompt.
 */
export function useWarnBeforeUnload(warn: boolean) {
  useEffect(() => {
    if (!warn) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [warn]);
}
