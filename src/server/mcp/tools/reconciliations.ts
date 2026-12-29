import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { isIsoMonth, serverPostedThroughDay } from "@/lib/dates";
import { readExpenseHistory } from "@/server/data/expense-history";
import { readReconciliationMonth } from "@/server/data/read-month";
import { defineTool } from "@/server/mcp/define-tool";
import { RECONCILIATIONS_READ } from "@/server/mcp/scopes";

const MALFORMED_MONTH = "month must be YYYY-MM";

const monthSchema = z.object({
  month: z
    .string()
    .refine(isIsoMonth, MALFORMED_MONTH)
    .describe("The month to read, as YYYY-MM."),
});

const getReconciliationTool = defineTool({
  name: "get_reconciliation",
  title: "Get reconciliation",
  description:
    "Get a month's reconciliation, as the Reconcile page shows it. reconciliation holds the inputs entered for the month (account, card, holding and expense amounts by id, and alreadyInvestedThisMonth, absent meaning 0, as entered before investment trades were recorded on the Investments page), or null if nothing was entered. Once the month has a recorded trade, its trades take alreadyInvestedThisMonth's place: outcome.result.trade.alreadyInvestedThisMonth is then the month's recorded buys less its sales, negative when more was sold. A recorded sale lowers a sale the ledgers call for and is added back to the investment margin, so it isn't read as a market loss; a recorded trade never adds a trade the other way. What was sold beyond a sale the ledgers call for also lowers a Conservative sale of the lead. reconciliation.accountBalancesUpdatedAt gives, by account id, when each cash balance was last written: a trade recorded after its settlement account's time (and not dated before that day in UTC−12, the earliest it is anywhere), or one dated after that day in UTC+14, the latest it is anywhere, however early it was recorded, is not in that balance yet, so it counts as cash already moved through that account (a trade naming no account goes by the trade account), and outcome.result.recordedSettlements lists those trades by account (a buy positive, a sale negative). reconciliation.holdingBalancesUpdatedAt does the same for each entered holding balance: it counts the holding's trades recorded since, listed in outcome.result.recordedHoldingTrades. A balance with no time counts from reconciliation.updatedAt. The outcome counts from the cash after them, so a recorded trade is never recommended again. A fixed expense is never entered: it always counts at its own amount and is never estimated. A card with a statementBalance but no totalBalance counts its total as the statement balance, unless outcome.missingCardIds lists it. Once the month has closed, reconciliation.closed is its fixed snapshot: each row with its name at close, every counted expense at its counted amount (estimated: true when it was counted at its expected amount), the posture and the outcome; a closed month never changes. reconciliation.closedUnreadable is true instead when the month closed but its snapshot can't be read. outcome is the recommendation: worked out with today's setup while the month is open, as it closed after. It is absent, with posture, for a month that has ended without a readable snapshot (nothing was entered, or it couldn't close), as the Reconcile page shows none. posture is the investment posture the outcome is worked out under. outcome.estimatedExpenseIds lists the expenses counted at their expected amount because none was entered; outcome.estimatedHoldingIds, when present, lists the holdings with no balance entered that counted at their estimate: the holding's latest value entered on a day up to today within the month, plus the buys and less the sales recorded after that day (a trade on that day is taken to be in it), never below 0; a holding balance entered for a month is also recorded as that day's value. A closed month keeps such a holding's estimate as its balance, with estimated: true. outcome.holdingsNeeded is true when the ledgers hold investment money but no holdings are set up; outcome.result is absent until every account balance, every holding's balance or estimate, and every card's statement balance is entered. In outcome.result, tierTargets are each tier's full target; when there is a cashGap, the Reconcile page shows the targets lowered by it (taken from longTerm first, then reserve, then shortTerm, none below 0), and tierTransfers are planned on those lowered targets. outcome.result.accountTargets splits each tier's target over its cash accounts (float, pays for bills, holds for card reserves and the balance it keeps beyond those, and target). Accounts keep their balances unless another tier needs the money: a tier short of its target takes the shortfall on its largest balance (the primary in shortTerm), and a tier with more than its target gives it from its largest balance first, each down to its float and bills; a cashGap then takes those, highest first; accountTransfers move each account to its target, every one to or from primaryAccountId (the shortTerm account the user pinned as Primary on the Accounts page, which balances never move; with none chosen, the shortTerm account with the highest target, or any account's highest without one; primaryInferred is true when it was worked out rather than chosen, and absent on months closed before it, which were all worked out), and tradeAccountId is the account that settles the trade, or any part of it no holding names an account for. tradeSettlements splits the trade by the cash account each part settles through (a buy positive, a sale negative): each holding's share of a buy comes out of its settlementAccountId, and its share of a sale goes into it, with any holding naming no account settling through tradeAccountId; absent from months closed before it, where tradeAccountId settles all of it. holdingAllocations splits a buy by holding (allocatedAmount to buy); holdingSales, present only with a sale, splits it by holding (allocatedAmount to sell, positive): each holding's ideal is its target share of the holdings' total after the sale, and the sale comes from the holdings above their ideal in proportion to how far above. A sale in a month closed before holdingSales went wholly into tradeAccountId. A month closed before these existed has none of them: use tierTransfers. If a second text block names records that couldn't be read, outcome.result may be wrong unless reconciliation.closed is present, so don't rely on it: the Reconcile page gives no recommendation while a holding can't be read. A key naming another month (reconciliations/YYYY-MM) doesn't affect this one. hasEnded says the month has ended everywhere (at 12:00 UTC on the next month's 1st); an ended month is read-only. An open month's ledger figures count only transactions dated on or before the server's today (the day in UTC−12, the earliest it is anywhere): one dated later is scheduled and counts from its date. The Reconcile page cuts at the user's own today, so for up to 26 hours after the user's midnight its figures can count a transaction dated that day that this outcome doesn't yet.",
  inputSchema: monthSchema,
  scopes: [RECONCILIATIONS_READ],
  handler: async (ctx, { month }) => {
    const now = new Date();
    const read = await readReconciliationMonth(ctx.uid, month, {
      now,
      postedThrough: serverPostedThroughDay(now),
    });
    if (!read) {
      throw new Error(MALFORMED_MONTH);
    }
    return read;
  },
});

const expenseHistorySchema = z.object({
  id: z
    .string()
    .min(1)
    .describe(
      "The recurring expense's (Bill's) id. To find it by name, read a recent closed month with get_reconciliation and match the name in reconciliation.closed.expenses, which is the name it had then. An expense deleted since has no history.",
    ),
  month: z
    .string()
    .refine(isIsoMonth, MALFORMED_MONTH)
    .describe("The last month of the history, as YYYY-MM."),
});

const getExpenseHistoryTool = defineTool({
  name: "get_expense_history",
  title: "Get expense history",
  description:
    "Get what a recurring expense cost in each of the 12 months ending with month, from those months' reconciliations, as its page, /bills/{id}, shows it (the page ends with last month). The app calls a recurring expense a Bill. months lists them newest first. amount is what the month counted; it is absent when the month has no reconciliation or didn't count the expense, such as one charged to a credit card. estimated is true when no amount was entered, so the month counted the expected amount. recordedName is the expense's name in that month when it differs from today's. average is the mean of the amounts that weren't estimated, absent if there are none. expense is the expense as it is set up today.",
  inputSchema: expenseHistorySchema,
  scopes: [RECONCILIATIONS_READ],
  handler: async (ctx, { id, month }) => {
    const read = await readExpenseHistory(ctx.uid, id, month, new Date());
    if (!read) {
      throw new Error(`Expense not found: ${id}`);
    }
    return read;
  },
});

const reconciliationTools = [getExpenseHistoryTool, getReconciliationTool];

export function registerReconciliationTools(server: McpServer): void {
  for (const register of reconciliationTools) {
    register(server);
  }
}
