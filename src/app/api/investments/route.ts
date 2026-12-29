import { NextResponse } from "next/server";

import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { writeDueBillsBeforeRead } from "@/server/data/due-bills";
import { getInvestmentsSummary } from "@/server/data/investments-summary";
import { postedThroughParam } from "@/server/http/posted-through";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/investments?month=YYYY-MM&postedThrough=YYYY-MM-DD` — the
 * Investments page's figures, counting the transactions dated by
 * `postedThrough`, the browser's today (#1157).
 */
export const GET = withIdentity(async (uid, request) => {
  const month = request.nextUrl.searchParams.get("month") ?? "";
  const bounds = monthBounds(month);
  if (!bounds) {
    return NextResponse.json(
      { error: "month must be YYYY-MM" },
      { status: 400 },
    );
  }
  const param = postedThroughParam(request);
  if (!param.ok) return param.response;
  await writeDueBillsBeforeRead(uid, new Date());
  const data = await getInvestmentsSummary(uid, month, bounds, {
    now: new Date(),
    postedThrough: param.postedThrough,
  });
  return NextResponse.json({ month, ...data });
});
