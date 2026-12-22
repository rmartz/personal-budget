import { type NextRequest, NextResponse } from "next/server";

import {
  type CalendarDay,
  calendarDaySchema,
  clampToTodaySomewhere,
  serverPostedThroughDay,
} from "@/lib/calendar-day";

export type PostedThroughParam =
  | { ok: true; postedThrough: CalendarDay }
  | { ok: false; response: NextResponse };

/**
 * The `postedThrough` query parameter of a read that computes live figures:
 * the browser's local today, which they are cut at (#1157).
 *
 * The server can't know the user's timezone, so it moves a day that isn't
 * today anywhere into the days that are (`clampToTodaySomewhere`), rather
 * than refusing the read: a browser clock that is wrong, or a tab that slept
 * past midnight, still gets figures, off by a day at most. A read without
 * one, from a tab loaded before the parameter existed, is cut at the
 * server's own day (`serverPostedThroughDay`). Only a value that isn't a day
 * at all is answered with a 400.
 */
export function postedThroughParam(request: NextRequest): PostedThroughParam {
  const now = new Date();
  const raw = request.nextUrl.searchParams.get("postedThrough");
  if (raw === null) {
    return { ok: true, postedThrough: serverPostedThroughDay(now) };
  }
  const parsed = calendarDaySchema.safeParse(raw);
  return parsed.success
    ? { ok: true, postedThrough: clampToTodaySomewhere(parsed.data, now) }
    : {
        ok: false,
        response: NextResponse.json(
          { error: "postedThrough must be a day, as YYYY-MM-DD" },
          { status: 400 },
        ),
      };
}
