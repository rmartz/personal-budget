"use client";

import { useEffect, useRef } from "react";

import {
  dismissSaveFailureToast,
  showSaveFailureToast,
} from "@/components/reconcile/save-failure-toast";

/**
 * Keeps one toast per month whose edits couldn't be saved. `failures` gives
 * each such month the numbers of its failed edits. A toast shows once per set
 * of failures, so one the user dismissed comes back only for a new failure,
 * and goes once the month has none. Leaving the page takes them all away.
 */
export function useSaveFailureToasts(
  failures: Record<string, number[]>,
  retry: (month: string) => void,
) {
  // Each month's toast, and the failures it was shown for.
  const shown = useRef(
    new Map<string, { id: string | number; signature: string }>(),
  );

  useEffect(() => {
    for (const [month, edits] of Object.entries(failures)) {
      const signature = edits.join(",");
      const current = shown.current.get(month);
      if (current?.signature === signature) continue;
      if (current) dismissSaveFailureToast(current.id);
      const id = showSaveFailureToast(month, () => {
        retry(month);
      });
      shown.current.set(month, { id, signature });
    }
    for (const [month, { id }] of [...shown.current]) {
      if (month in failures) continue;
      shown.current.delete(month);
      dismissSaveFailureToast(id);
    }
  }, [failures, retry]);

  useEffect(() => {
    const toasts = shown.current;
    return () => {
      for (const { id } of toasts.values()) dismissSaveFailureToast(id);
      toasts.clear();
    };
  }, []);
}
