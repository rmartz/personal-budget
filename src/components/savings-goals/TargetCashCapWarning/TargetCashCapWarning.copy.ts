export const TARGET_CASH_CAP_WARNING_COPY = {
  message: ({ cashCap, ledgerName }: { cashCap: string; ledgerName: string }) =>
    `This target is above the ${cashCap} cash cap of ${ledgerName} and may require selling investments.`,
} as const;
