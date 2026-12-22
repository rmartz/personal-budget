import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { DEFAULT_LEDGER_NAME } from "@/lib/ledgers/default-ledger";
import {
  createLedgerSchema,
  ledgerIdSchema,
  ledgerUpdateFields,
  updateLedgerSchema,
} from "@/lib/ledgers/schema";
import { updateLedger } from "@/server/data/ledger-update";
import * as ledgers from "@/server/data/ledgers";
import { defineTool } from "@/server/mcp/define-tool";
import { LEDGERS_READ, LEDGERS_WRITE } from "@/server/mcp/scopes";

const idSchema = z.object({ id: ledgerIdSchema });
const updateSchema = z.object({ id: ledgerIdSchema, ...ledgerUpdateFields });

const listLedgersTool = defineTool({
  name: "list_ledgers",
  title: "List ledgers",
  description: `List all budget ledgers for the authenticated user, each with its computed cashBalance and investmentBalance (as get_ledger_balance returns them). Each ledger with activity includes lastActivity: its most recent transaction's date (a YYYY-MM-DD calendar day) and signed amount (positive for a deposit, negative for an expense). A starting balance or a move between the ledger's cash and its investments (kind investmentMove) isn't activity, so it's skipped, and a ledger with nothing else has no lastActivity. A user with no ledgers is first given one empty ledger named ${DEFAULT_LEDGER_NAME}.`,
  inputSchema: z.object({}),
  scopes: [LEDGERS_READ],
  handler: (ctx) => ledgers.listLedgers(ctx.uid),
});

const getLedgerTool = defineTool({
  name: "get_ledger",
  title: "Get ledger",
  description: "Get a single budget ledger by its id.",
  inputSchema: idSchema,
  scopes: [LEDGERS_READ],
  handler: (ctx, { id }) => ledgers.getLedger(ctx.uid, id),
});

const getLedgerBalanceTool = defineTool({
  name: "get_ledger_balance",
  title: "Get ledger balance",
  description:
    "Get a budget ledger's computed cash and investment balance by settling its transactions one day at a time (a day's deposits net against its expenses). cashBalance is negative when the ledger is overspent; investmentBalance is never negative.",
  inputSchema: idSchema,
  scopes: [LEDGERS_READ],
  handler: (ctx, { id }) => ledgers.getLedgerBalance(ctx.uid, id),
});

const createLedgerTool = defineTool({
  name: "create_ledger",
  title: "Create ledger",
  description:
    "Create a new budget ledger with a name and optional cash cap. startingCash and startingInvested, optional, are the money it starts with in cash and already invested (startingCash may be negative for a ledger that starts owing money; startingInvested may not); together they are saved as its starting balance, a one-off deposit left out of goal projections, with the invested part going straight to investments. Either needs startedOn, the user's today as a YYYY-MM-DD calendar day.",
  inputSchema: createLedgerSchema,
  scopes: [LEDGERS_WRITE],
  handler: (ctx, input) => ledgers.createLedger(ctx.uid, input),
});

const updateLedgerTool = defineTool({
  name: "update_ledger",
  title: "Update ledger",
  description:
    "Update a budget ledger's name and/or cash cap (null removes the cap). Changing cashCap requires changedOn, the user's today as a YYYY-MM-DD calendar day: the new cap applies from that day on, and earlier days keep the cap they had, so past cash and invested balances don't change. startingCash and startingInvested, given together, set the ledger's starting balance (both 0 removes it; startingCash may be negative, startingInvested may not); this works only during the month the ledger was created.",
  inputSchema: updateSchema,
  scopes: [LEDGERS_WRITE],
  handler: async (ctx, { id, ...updates }) => {
    const validation = updateLedgerSchema.safeParse(updates);
    if (!validation.success) {
      throw new Error(
        validation.error.issues[0]?.message ??
          "At least one field must be provided",
      );
    }
    const existing = await ledgers.getLedger(ctx.uid, id);
    if (!existing) {
      throw new Error(`Ledger not found: ${id}`);
    }
    await updateLedger(ctx.uid, id, validation.data);
    return ledgers.getLedger(ctx.uid, id);
  },
});

const deleteLedgerTool = defineTool({
  name: "delete_ledger",
  title: "Delete ledger",
  description: `Delete a budget ledger along with its transactions and savings goals. If it was the only one, the next read of the ledgers creates a new, empty ledger named ${DEFAULT_LEDGER_NAME} in its place.`,
  inputSchema: idSchema,
  scopes: [LEDGERS_WRITE],
  handler: async (ctx, { id }) => {
    await ledgers.deleteLedger(ctx.uid, id);
    return { deleted: id };
  },
});

const ledgerTools = [
  createLedgerTool,
  deleteLedgerTool,
  getLedgerBalanceTool,
  getLedgerTool,
  listLedgersTool,
  updateLedgerTool,
];

export function registerLedgerTools(server: McpServer): void {
  for (const register of ledgerTools) {
    register(server);
  }
}
