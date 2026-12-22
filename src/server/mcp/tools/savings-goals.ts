import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { serverPostedThroughDay } from "@/lib/dates";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { computeGoalProgress } from "@/lib/goal-progress";
import { ledgerIdSchema } from "@/lib/ledgers/schema";
import * as savingsGoals from "@/server/data/savings-goals";
import { defineTool } from "@/server/mcp/define-tool";
import { GOALS_READ } from "@/server/mcp/scopes";

const listSchema = z.object({ ledgerId: ledgerIdSchema });
const getSchema = z.object({ ledgerId: ledgerIdSchema, id: ledgerIdSchema });

// `fundedAmount` is derived by replaying the ledger, as the app does, and
// counts money already spent on the goal, so each goal also carries the
// figures the app shows: spent, currently funded, left to fund, the
// remaining target (target less spent, negative once spending passes it), how
// far it is over target, what it owes for purchases beyond its funding, its
// funded percentage, whether it is fully spent, and its standing (funding,
// funded, owed or overspent).
//
// Funding counts only the transactions dated by the server's today (#1157):
// MCP reads have no browser to say what day it is for the user.
const SCHEDULED_DESCRIPTION =
  " Funding counts only transactions dated on or before the server's today (the day in UTC−12, the earliest it is anywhere): a deposit dated later is scheduled and funds nothing until its date. The app cuts at the user's own today, so for up to about a day after the user's midnight a transaction dated that day can count in the app before it does here.";

function withProgress(goal: FundedGoal) {
  return { ...goal, progress: computeGoalProgress(goal) };
}

const listSavingsGoalsTool = defineTool({
  name: "list_savings_goals",
  title: "List savings goals",
  description:
    "List all savings goals for a budget ledger, open and closed, with each goal's closing day if closed and the purchase it closed on, if any, its purchases and its spent, currently funded, left-to-fund, remaining-target, over-target and owed (spent ahead of its funding) figures, its funded percentage, whether it is fully spent, and its standing: funding, funded, owed while its ledger purchases are ahead of its funding and later deposits are filling it, or overspent once its purchases pass its target, whether or not it is still owed." +
    SCHEDULED_DESCRIPTION,
  inputSchema: listSchema,
  scopes: [GOALS_READ],
  handler: async (ctx, { ledgerId }) =>
    (
      await savingsGoals.listFundedSavingsGoals(
        ctx.uid,
        ledgerId,
        serverPostedThroughDay(new Date()),
      )
    ).map(withProgress),
});

const getSavingsGoalTool = defineTool({
  name: "get_savings_goal",
  title: "Get savings goal",
  description:
    "Get a single savings goal from a budget ledger by its id, with its closing day if closed and the purchase it closed on, if any, its purchases and its spent, currently funded, left-to-fund, remaining-target, over-target and owed (spent ahead of its funding) figures, its funded percentage, whether it is fully spent, and its standing: funding, funded, owed while its ledger purchases are ahead of its funding and later deposits are filling it, or overspent once its purchases pass its target, whether or not it is still owed." +
    SCHEDULED_DESCRIPTION,
  inputSchema: getSchema,
  scopes: [GOALS_READ],
  handler: async (ctx, { ledgerId, id }) => {
    const goal = await savingsGoals.getFundedSavingsGoal(
      ctx.uid,
      ledgerId,
      id,
      serverPostedThroughDay(new Date()),
    );
    return goal === undefined ? undefined : withProgress(goal);
  },
});

const savingsGoalTools = [getSavingsGoalTool, listSavingsGoalsTool];

export function registerSavingsGoalTools(server: McpServer): void {
  for (const register of savingsGoalTools) {
    register(server);
  }
}
