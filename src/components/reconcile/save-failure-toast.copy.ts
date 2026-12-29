export const SAVE_FAILURE_TOAST_COPY = {
  billPayment: ({ day, name }: { day: string; name: string }) =>
    `${name} on ${day}`,
  failed: ({ name }: { name: string }) => `Couldn't save ${name}`,
  retry: "Retry",
} as const;
