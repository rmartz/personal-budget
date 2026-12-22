import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { serverPostedThroughDay } from "@/lib/dates";
import { isPosted } from "@/lib/ledgers/scheduled";
import { ledgerIdSchema } from "@/lib/ledgers/schema";
import * as transactions from "@/server/data/transactions";
import { defineTool } from "@/server/mcp/define-tool";
import { TRANSACTIONS_READ } from "@/server/mcp/scopes";

const listSchema = z.object({ ledgerId: ledgerIdSchema });
const getSchema = z.object({ ledgerId: ledgerIdSchema, id: ledgerIdSchema });

const GOAL_LINK_DESCRIPTION =
  'goalId, when present, names a savings goal: on an expense, the goal it was a purchase for, or the budget it was spent from (a budget collects a monthly allowance from deposits, up to its cap if it has one; goal reads leave budgets out); on a deposit, the goal it is earmarked for, which it funds first. Once that goal has moved to another ledger, it may name the record the goal left behind, which goal reads leave out, or no goal at all. With a transferId as well, the transaction is half of a moved goal\'s funding transfer between ledgers. kind, when present, sets a deposit for all goals apart: "oneOff" for a one-off deposit such as a bonus, gift or refund, or "startingBalance" for the money a ledger started with. Either funds goals as any deposit does, but goal ETA projections leave it out of the deposit rate. investedAmount, only on a starting balance, is what was already invested (its cash part is amount minus investedAmount, and may be negative, so investedAmount may exceed amount): it goes straight to the invested balance of the ledger and is no buy. kind "investmentMove" marks no deposit at all but a move between the ledger\'s cash and its investments: its amount is 0, and investedChange is how far it changed the invested balance (positive into investments, negative back to cash); the total is unchanged.';

const listTransactionsTool = defineTool({
  name: "list_transactions",
  title: "List transactions",
  description: `List all transactions for a budget ledger. Each date is the calendar day the user picked, as YYYY-MM-DD; createdAt is when it was entered; order is a key that sorts transactions on the same day. scheduled is true for a transaction dated after the server's today (the day in UTC−12, the earliest it is anywhere): it doesn't count in balances or goal funding until its date. The app cuts at the user's own today, so for up to 26 hours after the user's midnight a transaction dated that day can show as posted in the app while it is still scheduled here. ${GOAL_LINK_DESCRIPTION}`,
  inputSchema: listSchema,
  scopes: [TRANSACTIONS_READ],
  handler: async (ctx, { ledgerId }) => {
    // #1157: MCP reads have no browser to say what day it is for the user.
    const postedThrough = serverPostedThroughDay(new Date());
    return (await transactions.listTransactions(ctx.uid, ledgerId)).map(
      (tx) => ({ ...tx, scheduled: !isPosted(tx, postedThrough) }),
    );
  },
});

const getTransactionTool = defineTool({
  name: "get_transaction",
  title: "Get transaction",
  description: `Get a single transaction from a budget ledger by its id, with scheduled as list_transactions gives it. ${GOAL_LINK_DESCRIPTION}`,
  inputSchema: getSchema,
  scopes: [TRANSACTIONS_READ],
  handler: async (ctx, { ledgerId, id }) => {
    const tx = await transactions.getTransaction(ctx.uid, ledgerId, id);
    return tx === undefined
      ? undefined
      : {
          ...tx,
          scheduled: !isPosted(tx, serverPostedThroughDay(new Date())),
        };
  },
});

const transactionTools = [getTransactionTool, listTransactionsTool];

export function registerTransactionTools(server: McpServer): void {
  for (const register of transactionTools) {
    register(server);
  }
}
