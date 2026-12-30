import { NextResponse } from "next/server";

import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";
import { postedThroughParam } from "@/server/http/posted-through";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/ledger-figures?month=YYYY-MM&postedThrough=YYYY-MM-DD` —
 * per-ledger figures for a month, counting the transactions dated by
 * `postedThrough`, the browser's today (#1157), and the month's Bill payments
 * that Everyday holds (`billPayments`, #1291).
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
  const figures = await getMonthLedgerFigures(uid, bounds, param.postedThrough);
  return NextResponse.json({ month, ...figures });
});
