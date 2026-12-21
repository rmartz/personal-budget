export const TARGET_CASH_CAP_WARNING_COPY = {
  message: (cashCap: string) =>
    `This target is above the ledger's ${cashCap} cash cap and may require selling investments.`,
} as const;
