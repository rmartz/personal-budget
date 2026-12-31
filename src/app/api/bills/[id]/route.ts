import { NextResponse } from "next/server";

import { getBillHistory } from "@/server/data/bills";
import { postedThroughParam } from "@/server/http/posted-through";
import { withIdentity } from "@/server/http/with-identity";

interface BillRouteContext {
  params: Promise<{ id: string }>;
}

/**
 * `GET /api/bills/{id}?postedThrough=YYYY-MM-DD` — one Bill with its payments
 * from its Ledger, latest first (#1291), or 404. The `get_bill_history` MCP
 * tool reads the same (`getBillHistory`).
 */
export const GET = withIdentity<BillRouteContext>(
  async (uid, request, { params }) => {
    const { id } = await params;
    const param = postedThroughParam(request);
    if (!param.ok) return param.response;
    const history = await getBillHistory(uid, id, param.postedThrough);
    return history === undefined
      ? NextResponse.json({ error: "Bill not found" }, { status: 404 })
      : NextResponse.json(history);
  },
);
