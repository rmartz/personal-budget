import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { isIsoMonth, serverPostedThroughDay } from "@/lib/dates";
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
    "Get a month's reconciliation, as the Reconcile page shows it. reconciliation holds the inputs entered for the month (account, card and holding amounts by id; alreadyInvestedThisMonth, absent meaning 0, as entered before investment trades were recorded on the Investments page; and paidBillPayments, the Bill payments the user marked paid, by transaction id, absent meaning none), or null if nothing was entered. Once the month has a recorded trade, its trades take alreadyInvestedThisMonth's place: outcome.result.trade.alreadyInvestedThisMonth is then the month's recorded buys less its sales, negative when more was sold. A recorded sale lowers a sale the ledgers call for and is added back to the investment margin, so it isn't read as a market loss; a recorded trade never adds a trade the other way. What was sold beyond a sale the ledgers call for also lowers a Conservative sale of the lead. reconciliation.accountBalancesUpdatedAt gives, by account id, when each cash balance was last written: a trade recorded after its settlement account's time (and not dated before that day in UTC−12, the earliest it is anywhere), or one dated after that day in UTC+14, the latest it is anywhere, however early it was recorded, is not in that balance yet, so it counts as cash already moved through that account (a trade naming no account goes by the trade account), and outcome.result.recordedSettlements lists those trades by account (a buy positive, a sale negative). reconciliation.holdingBalancesUpdatedAt does the same for each entered holding balance: it counts the holding's trades recorded since, listed in outcome.result.recordedHoldingTrades. A balance with no time counts from reconciliation.updatedAt. The outcome counts from the cash after them, so a recorded trade is never recommended again. Bills are Ledger records (see list_bills), and each of their payments is a Ledger expense. shortTerm holds cash for every payment dated in the month, in full and whether or not it has posted, whatever day the balances were entered, until the user marks it paid in reconciliation.paidBillPayments, which says the money has already left the balance entered; so balances entered after a payment left the bank show that much short while it is unmarked. A mark whose payment was deleted or moved out of the month does nothing. A Bill naming no account is paid from the primary account. The ledger figures count every one of those payments as already paid, marked or not, so longTerm never keeps the same money. A payment charged to a credit card is never held in shortTerm: it counts from its date, and the card's balances cover it then. A card with a statementBalance but no totalBalance counts its total as the statement balance, unless outcome.missingCardIds lists it. Once the month has closed, reconciliation.closed is its fixed snapshot: each row with its name at close, every Bill payment dated in the month and not charged to a card, in closed.expenses, at its amount then (id is the payment's transaction id, with its billId, ledgerId and dueOn, estimated: true while it was the Bill's estimate, and paid: true if the user had marked it paid; a month closed before Bills were on Ledgers has one row a Bill for the month, with none of those three and the Bill's old id), the posture and the outcome; a closed month never changes. reconciliation.closedUnreadable is true instead when the month closed but its snapshot can't be read. outcome is the recommendation: worked out with today's setup while the month is open, as it closed after. It is absent, with posture, for a month that has ended without a readable snapshot (nothing was entered, or it couldn't close), as the Reconcile page shows none. posture is the investment posture the outcome is worked out under. outcome.estimatedExpenseIds lists the held Bill payments (none marked paid) still at their Bill's estimate, by transaction id; outcome.estimatedHoldingIds, when present, lists the holdings with no balance entered that counted at their estimate: the holding's latest value entered on a day up to today within the month, plus the buys and less the sales recorded after that day (a trade on that day is taken to be in it), never below 0; a holding balance entered for a month is also recorded as that day's value. A closed month keeps such a holding's estimate as its balance, with estimated: true. outcome.holdingsNeeded is true when the ledgers hold investment money but no holdings are set up; outcome.result is absent until every account balance, every holding's balance or estimate, and every card's statement balance is entered. In outcome.result, tierTargets are each tier's full target; when there is a cashGap, the Reconcile page shows the targets lowered by it (taken from longTerm first, then reserve, then shortTerm, none below 0), and tierTransfers are planned on those lowered targets. outcome.result.accountTargets splits each tier's target over its cash accounts (float, pays for bills, holds for card reserves and the balance it keeps beyond those, and target). Accounts keep their balances unless another tier needs the money: a tier short of its target takes the shortfall on its largest balance (the primary in shortTerm), and a tier with more than its target gives it from its largest balance first, each down to its float and bills; a cashGap then takes those, highest first; accountTransfers move each account to its target, every one to or from primaryAccountId (the shortTerm account the user pinned as Primary on the Accounts page, which balances never move; with none chosen, the shortTerm account with the highest target, or any account's highest without one; primaryInferred is true when it was worked out rather than chosen, and absent on months closed before it, which were all worked out), and tradeAccountId is the account that settles the trade, or any part of it no holding names an account for. tradeSettlements splits the trade by the cash account each part settles through (a buy positive, a sale negative): each holding's share of a buy comes out of its settlementAccountId, and its share of a sale goes into it, with any holding naming no account settling through tradeAccountId; absent from months closed before it, where tradeAccountId settles all of it. holdingAllocations splits a buy by holding (allocatedAmount to buy); holdingSales, present only with a sale, splits it by holding (allocatedAmount to sell, positive): each holding's ideal is its target share of the holdings' total after the sale, and the sale comes from the holdings above their ideal in proportion to how far above. A sale in a month closed before holdingSales went wholly into tradeAccountId. A month closed before these existed has none of them: use tierTransfers. If a second text block names records that couldn't be read, outcome.result may be wrong unless reconciliation.closed is present, so don't rely on it: the Reconcile page gives no recommendation while a holding can't be read. A key naming another month (reconciliations/YYYY-MM) doesn't affect this one. hasEnded says the month has ended everywhere (at 12:00 UTC on the next month's 1st); an ended month is read-only. Besides the held Bill payments, an open month's ledger figures count only transactions dated on or before the server's today (the day in UTC−12, the earliest it is anywhere): one dated later is scheduled and counts from its date. The Reconcile page cuts at the user's own today, so for up to 26 hours after the user's midnight its figures can count a transaction dated that day that this outcome doesn't yet.",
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

const reconciliationTools = [getReconciliationTool];

export function registerReconciliationTools(server: McpServer): void {
  for (const register of reconciliationTools) {
    register(server);
  }
}
