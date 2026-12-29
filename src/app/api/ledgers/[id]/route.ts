import { NextResponse } from "next/server";

import { ledgerIdSchema, updateLedgerSchema } from "@/lib/ledgers/schema";
import { writeDueBillsBeforeRead } from "@/server/data/due-bills";
import { StartingBalanceClosedError } from "@/server/data/ledger-starting-balance";
import { updateLedger } from "@/server/data/ledger-update";
import { deleteLedger, getLedger } from "@/server/data/ledgers";
import { withIdentity } from "@/server/http/with-identity";

interface LedgerRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withIdentity<LedgerRouteContext>(
  async (uid, _request, { params }) => {
    const { id } = await params;
    if (!ledgerIdSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid ledger id" }, { status: 400 });
    }
    // Its Bills' payments are written first (#1291).
    await writeDueBillsBeforeRead(uid, new Date());
    const ledger = await getLedger(uid, id);
    if (!ledger) {
      return NextResponse.json({ error: "Ledger not found" }, { status: 404 });
    }
    return NextResponse.json({ ledger });
  },
);

export const PATCH = withIdentity<LedgerRouteContext>(
  async (uid, request, { params }) => {
    const { id } = await params;
    if (!ledgerIdSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid ledger id" }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = updateLedgerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    if (!(await getLedger(uid, id))) {
      return NextResponse.json({ error: "Ledger not found" }, { status: 404 });
    }

    try {
      await updateLedger(uid, id, parsed.data);
    } catch (error) {
      if (error instanceof StartingBalanceClosedError) {
        return NextResponse.json({ error: error.message }, { status: 409 });
      }
      throw error;
    }
    const ledger = await getLedger(uid, id);
    return NextResponse.json({ ledger });
  },
);

export const DELETE = withIdentity<LedgerRouteContext>(
  async (uid, _request, { params }) => {
    const { id } = await params;
    if (!ledgerIdSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid ledger id" }, { status: 400 });
    }
    await deleteLedger(uid, id);
    return new NextResponse(null, { status: 204 });
  },
);
