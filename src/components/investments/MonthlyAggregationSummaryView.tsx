"use client";

import {
  LEDGER_INVESTMENT_TABLE_COPY,
  MONTHLY_AGGREGATION_SUMMARY_COPY,
} from "@/components/investments/copy";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import { cn } from "@/lib/utils";

export interface MonthlyAggregationSummaryViewProps {
  rows: LedgerMonthFigures[];
}

export function MonthlyAggregationSummaryView({
  rows,
}: MonthlyAggregationSummaryViewProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle className="text-sm font-semibold">
          {LEDGER_INVESTMENT_TABLE_COPY.title}
        </CardTitle>
        {rows.length > 0 && (
          <CardDescription>
            {LEDGER_INVESTMENT_TABLE_COPY.billsNote}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {rows.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">
            {MONTHLY_AGGREGATION_SUMMARY_COPY.noLedgerData}
          </p>
        ) : (
          // The table fits a phone's card, with its columns closer together. One
          // with very large amounts scrolls inside the card instead of widening
          // the page (#954). Ledger cash isn't shown: these figures count Bills
          // before the deposits that pay for them, so it can look overspent (#1421).
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-2 pl-4 font-medium sm:pr-4">
                    {LEDGER_INVESTMENT_TABLE_COPY.columnLedger}
                  </th>
                  <th className="px-2 py-2 text-right font-medium sm:px-4">
                    {LEDGER_INVESTMENT_TABLE_COPY.columnInvested}
                  </th>
                  <th className="py-2 pr-4 pl-2 text-right font-medium sm:pl-4">
                    {LEDGER_INVESTMENT_TABLE_COPY.columnNetBuySell}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.ledgerId}
                    className="alternating-row border-b last:border-b-0"
                  >
                    <td className="py-2 pr-2 pl-4 font-medium sm:pr-4">
                      {row.ledgerName}
                    </td>
                    <td className="px-2 py-2 text-right sm:px-4">
                      {formatCurrency(row.investmentBalance)}
                    </td>
                    <td
                      className={cn(
                        "py-2 pr-4 pl-2 text-right sm:pl-4",
                        row.monthlyInvestmentTarget >= 0 &&
                          "text-green-700 dark:text-green-400",
                      )}
                    >
                      {formatCurrency(row.monthlyInvestmentTarget)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
