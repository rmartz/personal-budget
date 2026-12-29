export const SAVE_FAILURE_TOAST_COPY = {
  billPaymentFailed: ({ day, name }: { day: string; name: string }) =>
    `Couldn't save the ${day} amount for ${name}`,
  monthFailed: ({ month }: { month: string }) => `Couldn't save ${month}`,
  retry: "Retry",
} as const;
