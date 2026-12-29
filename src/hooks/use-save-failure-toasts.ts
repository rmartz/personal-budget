"use client";

import { useEffect, useRef } from "react";

import {
  dismissSaveFailureToast,
  showSaveFailureToast,
} from "@/components/reconcile/save-failure-toast";

/**
 * Keeps one toast per month (or Bill payment) whose edits couldn't be saved.
 * `failures` gives each such key the numbers of its failed edits, and
 * `messageOf` what its toast says. A toast shows again only for a failed edit
 * it wasn't shown for, so one the user dismissed comes back only for a new
 * failure, and goes once the key has none. Leaving the page takes them all
 * away.
 */
export function useSaveFailureToasts(
  failures: Record<string, number[]>,
  retry: (key: string) => void,
  messageOf: (key: string) => string,
) {
  // Each key's toast, and the failed edits it was shown for.
  const shown = useRef(
    new Map<string, { edits: number[]; id: string | number }>(),
  );

  useEffect(() => {
    for (const [key, edits] of Object.entries(failures)) {
      const current = shown.current.get(key);
      if (current && edits.every((edit) => current.edits.includes(edit))) {
        // Fewer failures than shown, such as one re-entered since: no new one.
        shown.current.set(key, { edits, id: current.id });
        continue;
      }
      if (current) dismissSaveFailureToast(current.id);
      const id = showSaveFailureToast(messageOf(key), () => {
        retry(key);
      });
      shown.current.set(key, { edits, id });
    }
    for (const [key, { id }] of [...shown.current]) {
      if (key in failures) continue;
      shown.current.delete(key);
      dismissSaveFailureToast(id);
    }
  }, [failures, messageOf, retry]);

  useEffect(() => {
    const toasts = shown.current;
    return () => {
      for (const { id } of toasts.values()) dismissSaveFailureToast(id);
      toasts.clear();
    };
  }, []);
}
