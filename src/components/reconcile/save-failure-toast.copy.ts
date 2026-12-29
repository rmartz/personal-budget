export const SAVE_FAILURE_TOAST_COPY = {
  billPaymentFailed: ({ day, name }: { day: string; name: string }) =>
    `Couldn't save ${name} on ${day}`,
  monthFailed: ({ month }: { month: string }) => `Couldn't save ${month}`,
  retry: "Retry",
} as const;
