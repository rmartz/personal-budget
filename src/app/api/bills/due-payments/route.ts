import { NextResponse } from "next/server";

import { latestTodayCalendarDay } from "@/lib/dates";
import { writeDueBills } from "@/server/data/due-bills";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `POST /api/bills/due-payments` — writes the user's Bills' payments due
 * through the end of next month (`writeDueBills`, #1291). Called after a Bill
 * is saved, so its payments show straight away. Writing twice changes
 * nothing.
 */
export const POST = withIdentity(async (uid) => {
  const now = new Date();
  await writeDueBills(uid, latestTodayCalendarDay(now), now);
  return new NextResponse(null, { status: 204 });
});
