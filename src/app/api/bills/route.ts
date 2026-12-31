import { NextResponse } from "next/server";

import { listBills } from "@/server/data/bills";
import { postedThroughParam } from "@/server/http/posted-through";
import { withIdentity } from "@/server/http/with-identity";

/**
 * `GET /api/bills?postedThrough=YYYY-MM-DD` — every Ledger's open Bills, with
 * what the Bills page shows of each (#1291). The `list_bills` MCP tool reads
 * the same (`listBills`).
 */
export const GET = withIdentity(async (uid, request) => {
  const param = postedThroughParam(request);
  if (!param.ok) return param.response;
  return NextResponse.json({
    bills: await listBills(uid, param.postedThrough),
  });
});
