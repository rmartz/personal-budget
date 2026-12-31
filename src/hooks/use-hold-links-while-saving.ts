"use client";

import { useEffect, useRef } from "react";

import { isAgreedToLeave, leavingLink } from "@/hooks/use-warn-before-leaving";

/** How long a followed link waits for the save before the page asks. */
export const LINK_HOLD_MS = 1000;

interface HoldLinksOptions {
  hasFailed: boolean;
  isSaving: boolean;
  /** Saves what is still waiting for a pause in typing. */
  saveNow: () => void;
  warning: string;
}

/**
 * While `isSaving`, a link followed to another page of the app waits for the
 * save, then goes. Clicking a link blurs the field, which starts its save, so
 * asking at once would ask on nearly every such click. A save that takes
 * longer than `LINK_HOLD_MS` asks `warning`, and one that fails stays on the
 * page, which shows the failure. `useWarnBeforeLeaving` covers closing or
 * reloading.
 */
export function useHoldLinksWhileSaving({
  hasFailed,
  isSaving,
  saveNow,
  warning,
}: HoldLinksOptions) {
  const held = useRef<HTMLAnchorElement>(undefined);
  const latestSaveNow = useRef(saveNow);
  useEffect(() => {
    latestSaveNow.current = saveNow;
  }, [saveNow]);

  useEffect(() => {
    if (!isSaving) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isLettingThrough = false;
    const ask = () => {
      timer = undefined;
      const link = held.current;
      held.current = undefined;
      if (link === undefined || !window.confirm(warning)) return;
      isLettingThrough = true;
      link.click();
      isLettingThrough = false;
    };
    const onClick = (event: MouseEvent) => {
      const link = leavingLink(event);
      if (link === undefined || isLettingThrough || isAgreedToLeave(event))
        return;
      event.preventDefault();
      event.stopPropagation();
      held.current = link;
      timer ??= setTimeout(ask, LINK_HOLD_MS);
      latestSaveNow.current();
    };
    document.addEventListener("click", onClick, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick, true);
    };
  }, [isSaving, warning]);

  useEffect(() => {
    if (isSaving) return;
    const link = held.current;
    held.current = undefined;
    if (!hasFailed) link?.click();
  }, [hasFailed, isSaving]);
}
