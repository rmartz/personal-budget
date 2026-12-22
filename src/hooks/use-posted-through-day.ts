"use client";

import { useSyncExternalStore } from "react";

import { type CalendarDay, todayCalendarDay } from "@/lib/dates";

/** How long from `now` until the next local midnight. */
function msUntilNextLocalDay(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

// The events after which the day may have moved on with no timer firing: a
// computer that slept, or a tab the browser froze, delays a timer by as long.
const WAKE_EVENTS = ["focus", "pageshow"] as const;

// Every caller's re-render, fanned out from one timer and one set of
// listeners, so they all move on to the new day in the same task and React
// commits them together.
const subscribers = new Set<() => void>();
let stopWatching: (() => void) | undefined;

function notifyAll() {
  for (const onChange of subscribers) {
    onChange();
  }
}

/**
 * Starts watching for the local day to move on: at each local midnight, and
 * when the page is shown or focused again.
 */
function watchDay(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      notifyAll();
      arm();
    }, msUntilNextLocalDay(new Date()));
  };
  const wake = () => {
    notifyAll();
    arm();
  };
  arm();
  document.addEventListener("visibilitychange", wake);
  for (const event of WAKE_EVENTS) {
    window.addEventListener(event, wake);
  }
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
    for (const event of WAKE_EVENTS) {
      window.removeEventListener(event, wake);
    }
  };
}

/**
 * Adds a caller to the one watch shared by every caller, starting it for the
 * first and stopping it after the last.
 */
function subscribe(onChange: () => void): () => void {
  subscribers.add(onChange);
  stopWatching ??= watchDay();
  return () => {
    subscribers.delete(onChange);
    if (subscribers.size === 0) {
      stopWatching?.();
      stopWatching = undefined;
    }
  };
}

/**
 * The last day whose transactions have posted, for everything the app shows:
 * the browser's local today (#1157). A transaction dated on or before it
 * counts in balances, funding and this month's figures, and one dated later
 * is scheduled. It is the day the app dates what it writes, so a transaction
 * entered for today counts at once.
 *
 * It is read afresh at each local midnight and whenever the page is shown or
 * focused again, so a page left open, or one woken from sleep, counts a
 * scheduled transaction from its date. Reads that the server works out send
 * it as `postedThrough`, with it in their query key.
 */
export function usePostedThroughDay(): CalendarDay {
  return useSyncExternalStore(subscribe, todayCalendarDay, todayCalendarDay);
}
