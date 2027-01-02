import { NextResponse } from "next/server";

import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { getMonthLedgerFigures } from "@/server/data/ledger-figures";
import { postedThroughParam } from "@/server/http/posted-through";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/ledger-figures?month=YYYY-MM&postedThrough=YYYY-MM-DD` —
 * per-ledger figures for a month, counting the transactions dated by
 * `postedThrough`, the browser's today (#1157), and the month's Bill payments,
 * held or paid (`billPayments`, #1291). Deposits it doesn't count yet are in
 * `scheduledDeposits`, and `enteredEarlier` has the counts for balances entered
 * before a deposit's day (#1359). `earlierMonths` is what the Ledgers called for
 * in the months before, and `pastMonths` what was stored for them, to work out
 * what investments were kept (#1432).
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
