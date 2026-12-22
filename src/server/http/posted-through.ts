import { type NextRequest, NextResponse } from "next/server";

import type { CalendarDay } from "@/lib/dates";
import { postedThroughSchema } from "@/lib/ledgers/scheduled";

export type PostedThroughParam =
  | { ok: true; postedThrough: CalendarDay }
  | { ok: false; response: NextResponse };

/**
 * The `postedThrough` query parameter of a read that computes live figures:
 * the browser's local today, which they are cut at (#1157). Required, and
 * accepted only while it is today somewhere (`postedThroughSchema`); anything
 * else is answered with a 400.
 */
export function postedThroughParam(request: NextRequest): PostedThroughParam {
  const parsed = postedThroughSchema.safeParse(
    request.nextUrl.searchParams.get("postedThrough") ?? "",
  );
  return parsed.success
    ? { ok: true, postedThrough: parsed.data }
    : {
        ok: false,
        response: NextResponse.json(
          { error: "postedThrough must be today, as YYYY-MM-DD" },
          { status: 400 },
        ),
      };
}
