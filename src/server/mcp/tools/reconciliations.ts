import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { isIsoMonth } from "@/lib/dates";
import { readReconciliationMonth } from "@/server/data/read-month";
import { defineTool } from "@/server/mcp/define-tool";
import { RECONCILIATIONS_READ } from "@/server/mcp/scopes";

const monthSchema = z.object({
  month: z
    .string()
    .refine(isIsoMonth, "month must be YYYY-MM")
    .describe("The month to read, as YYYY-MM."),
});

const getReconciliationTool = defineTool({
  name: "get_reconciliation",
  title: "Get reconciliation",
  description:
    "Get a month's reconciliation, as the Reconcile page shows it. reconciliation holds the inputs entered for the month (account, card, holding and expense amounts by id, and alreadyInvestedThisMonth), or null if nothing was entered. Once the month has closed, reconciliation.closed is its fixed snapshot: each row with its name at close, every counted expense at its counted amount (estimated: true when it was counted at its expected amount), the posture and the outcome; a closed month never changes. reconciliation.closedUnreadable is true instead when the month closed but its snapshot can't be read; outcome is then absent. outcome is the recommendation: worked out with today's setup while the month is open, as it closed after. posture is the investment posture that outcome is worked out under. outcome.estimatedExpenseIds lists the expenses counted at their expected amount because none was entered, and outcome.result is absent until enough is entered. hasEnded says the month has ended everywhere (at 12:00 UTC on the next month's 1st); an ended month is read-only.",
  inputSchema: monthSchema,
  scopes: [RECONCILIATIONS_READ],
  handler: async (ctx, { month }) => {
    const read = await readReconciliationMonth(ctx.uid, month, new Date());
    if (!read) {
      throw new Error("month must be YYYY-MM");
    }
    return read;
  },
});

const reconciliationTools = [getReconciliationTool];

export function registerReconciliationTools(server: McpServer): void {
  for (const register of reconciliationTools) {
    register(server);
  }
}
