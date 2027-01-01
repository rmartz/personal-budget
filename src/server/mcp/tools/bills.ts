import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { serverPostedThroughDay } from "@/lib/dates";
import { ledgerIdSchema } from "@/lib/ledgers/schema";
import { getBillHistory, listBills } from "@/server/data/bills";
import { defineTool } from "@/server/mcp/define-tool";
import { GOALS_READ, TRANSACTIONS_READ } from "@/server/mcp/scopes";

const ENTRY_DESCRIPTION =
  " bill is the Bill's Ledger record: periodAmount is what one payment is expected to be, cadence how often it falls due (every so many units from anchorOn), and bill.bill holds its next due day not written yet (nextDueOn), whether its amount is the same every time (isFixed), and the Everyday account that pays it (payingAccountId) or the credit card it is charged to (cardId); with neither, the primary account pays it. bill.paymentChanges, when there, holds what the user changed about single payments to come, by due day and then by the day of the change; the latest counts: its own amount and date, skipped when it won't be made, or followsBill when it is back to what the Bill says. facts is what its row in the app shows, such as its next payment and what it has set aside (heldAmount), in dollars except projectedChangesCents and the cents of each of recentPayments, which are in cents. Funding counts only transactions dated on or before the server's today (the day in UTC−12, the earliest it is anywhere), so it can differ from the app's for up to 26 hours after the user's midnight.";

const listBillsTool = defineTool({
  name: "list_bills",
  title: "List Bills",
  description:
    "List the open Bills of every Ledger, as the Bills page (/bills) shows them, each Ledger's together and the next due first." +
    ENTRY_DESCRIPTION,
  inputSchema: z.object({}),
  scopes: [GOALS_READ, TRANSACTIONS_READ],
  handler: (ctx) => listBills(ctx.uid, serverPostedThroughDay(new Date())),
});

const getBillHistoryTool = defineTool({
  name: "get_bill_history",
  title: "Get Bill history",
  description:
    "Get one open Bill with every payment its Ledger has of it, as its page (/bills/{id}) shows it. payments lists them latest first, each once on its own date: id is the payment's transaction id, isPosted is false for one written ahead and still to come, and estimated is true while its amount is the Bill's estimate. What the Bill cost before Bills were on Ledgers isn't here: it is in the closed months' reconciliation.closed.expenses (get_reconciliation)." +
    ENTRY_DESCRIPTION,
  inputSchema: z.object({
    id: ledgerIdSchema.describe("The Bill's id, from list_bills."),
  }),
  scopes: [GOALS_READ, TRANSACTIONS_READ],
  handler: async (ctx, { id }) => {
    const history = await getBillHistory(
      ctx.uid,
      id,
      serverPostedThroughDay(new Date()),
    );
    if (history === undefined) throw new Error(`Bill not found: ${id}`);
    return history;
  },
});

const billTools = [getBillHistoryTool, listBillsTool];

export function registerBillTools(server: McpServer): void {
  for (const register of billTools) {
    register(server);
  }
}
