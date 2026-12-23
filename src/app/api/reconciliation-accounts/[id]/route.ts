import { NextResponse } from "next/server";

import { accountIdSchema, updateAccountSchema } from "@/lib/accounts/schema";
import {
  deleteReconciliationAccount,
  updateReconciliationAccount,
} from "@/server/data/reconciliation-account-changes";
import { withIdentity } from "@/server/http/with-identity";

interface ReconciliationAccountRouteContext {
  params: Promise<{ id: string }>;
}

function invalidId() {
  return NextResponse.json({ error: "Invalid account id" }, { status: 400 });
}

/**
 * `PATCH /api/reconciliation-accounts/{id}` — updates the account. A tier
 * change also clears what names it for a role the new tier doesn't fill.
 */
export const PATCH = withIdentity<ReconciliationAccountRouteContext>(
  async (uid, request, { params }) => {
    const { id } = await params;
    if (!accountIdSchema.safeParse(id).success) {
      return invalidId();
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = updateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    if (!(await updateReconciliationAccount(uid, id, parsed.data))) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    return new NextResponse(null, { status: 204 });
  },
);

/**
 * `DELETE /api/reconciliation-accounts/{id}` — deletes it and clears what
 * names it.
 */
export const DELETE = withIdentity<ReconciliationAccountRouteContext>(
  async (uid, _request, { params }) => {
    const { id } = await params;
    if (!accountIdSchema.safeParse(id).success) {
      return invalidId();
    }
    await deleteReconciliationAccount(uid, id);
    return new NextResponse(null, { status: 204 });
  },
);
