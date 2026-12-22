"use client";

import { useEffect, useState } from "react";

import { type CalendarDay, todayCalendarDay } from "@/lib/dates";

/** How long from `now` until the next local midnight. */
function msUntilNextLocalDay(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

/**
 * The last day whose transactions have posted, for everything the app shows:
 * the browser's local today (#1157). A transaction dated on or before it
 * counts in balances, funding and this month's figures, and one dated later
 * is scheduled. It is the day the app dates what it writes, so a transaction
 * entered for today counts at once.
 *
 * It moves on at the next local midnight, re-rendering the caller, so a page
 * left open counts a scheduled transaction from its date. Reads that the
 * server works out send it as `postedThrough`, with it in their query key.
 */
export function usePostedThroughDay(): CalendarDay {
  const [day, setDay] = useState(todayCalendarDay);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      timer = setTimeout(() => {
        const today = todayCalendarDay();
        // A timer can fire a little early, or the clock can move back.
        if (today === day) {
          arm();
        } else {
          setDay(today);
        }
      }, msUntilNextLocalDay(new Date()));
    };
    arm();
    return () => {
      clearTimeout(timer);
    };
  }, [day]);
  return day;
}
