import { NextResponse } from "next/server";

import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { listLedgerMonthFigures } from "@/server/data/ledger-figures";
import { withIdentity } from "@/server/http/with-identity";

/** `GET /api/ledger-figures?month=YYYY-MM` — per-ledger figures for a month. */
export const GET = withIdentity(async (uid, request) => {
  const month = request.nextUrl.searchParams.get("month") ?? "";
  const bounds = monthBounds(month);
  if (!bounds) {
    return NextResponse.json(
      { error: "month must be YYYY-MM" },
      { status: 400 },
    );
  }
  const ledgers = await listLedgerMonthFigures(uid, bounds);
  return NextResponse.json({ month, ledgers });
});
