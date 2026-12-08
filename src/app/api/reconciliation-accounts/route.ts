import { NextResponse } from "next/server";

import { listReconciliationAccounts } from "@/server/data/reconciliation";
import { withIdentity } from "@/server/http/with-identity";

export const GET = withIdentity(async (uid) => {
  const accounts = await listReconciliationAccounts(uid);
  return NextResponse.json({ accounts });
});
