"use client";

import { useEffect } from "react";

/**
 * The link a click would follow to another page of this app, or `undefined`
 * when the click stays on this page, opens elsewhere or leaves the app.
 */
export function leavingLink(event: MouseEvent): HTMLAnchorElement | undefined {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    !(event.target instanceof Element)
  ) {
    return undefined;
  }
  const link = event.target.closest("a[href]");
  if (
    !(link instanceof HTMLAnchorElement) ||
    link.hasAttribute("download") ||
    (link.target !== "" && link.target !== "_self")
  ) {
    return undefined;
  }
  const leavesPage =
    link.origin === window.location.origin &&
    link.pathname !== window.location.pathname;
  return leavesPage ? link : undefined;
}

// Clicks the user has agreed to, so a second warning on the page doesn't ask
// about the same one again.
const agreed = new WeakSet<MouseEvent>();

/** Whether the user has already agreed to leave by this click. */
export function isAgreedToLeave(event: MouseEvent): boolean {
  return agreed.has(event);
}

/**
 * While `warning` is set, leaving the page asks first. Reloading or closing it
 * shows the browser's own "leave site?" prompt. Following a link to another
 * page of the app asks `warning` with `confirm()`, since the app's router has
 * no prompt of its own, and stays when the user cancels. One listener on the
 * document covers every link, so none needs wiring by hand.
 *
 * While `isSaving`, only closing or reloading asks, since it can cut a save
 * off. `useHoldLinksWhileSaving` covers links within the app.
 */
export function useWarnBeforeLeaving(
  warning: string | undefined,
  isSaving = false,
) {
  const asksOnUnload = warning !== undefined || isSaving;
  useEffect(() => {
    if (!asksOnUnload) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [asksOnUnload]);

  useEffect(() => {
    if (warning === undefined) return;
    // Capture runs before the link's own handlers, so a cancelled click never
    // reaches the router.
    const onClick = (event: MouseEvent) => {
      if (leavingLink(event) === undefined || agreed.has(event)) return;
      if (window.confirm(warning)) {
        agreed.add(event);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
    };
  }, [warning]);
}
