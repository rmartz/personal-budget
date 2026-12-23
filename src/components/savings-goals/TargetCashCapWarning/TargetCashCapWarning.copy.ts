export const TARGET_CASH_CAP_WARNING_COPY = {
  message: ({ cashCap, ledgerName }: { cashCap: string; ledgerName: string }) =>
    `Above the ${cashCap} cash cap of ${ledgerName}, so it may need a sale.`,
} as const;
