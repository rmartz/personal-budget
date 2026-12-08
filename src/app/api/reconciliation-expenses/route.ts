import { NextResponse } from "next/server";

import { listReconciliationExpenses } from "@/server/data/reconciliation";
import { withIdentity } from "@/server/http/with-identity";

export const GET = withIdentity(async (uid) => {
  const expenses = await listReconciliationExpenses(uid);
  return NextResponse.json({ expenses });
});
