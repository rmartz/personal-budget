import { NextResponse } from "next/server";

import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { writeDueBillsBeforeRead } from "@/server/data/due-bills";
import { listLedgerMonthFigures } from "@/server/data/ledger-figures";
import { postedThroughParam } from "@/server/http/posted-through";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/ledger-figures?month=YYYY-MM&postedThrough=YYYY-MM-DD` —
 * per-ledger figures for a month, counting the transactions dated by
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
  const ledgers = await listLedgerMonthFigures(
    uid,
    bounds,
    param.postedThrough,
  );
  return NextResponse.json({ month, ledgers });
});
