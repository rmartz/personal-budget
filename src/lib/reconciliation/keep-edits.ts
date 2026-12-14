type Amounts = Record<string, number | undefined>;

/**
 * The amounts in `saved`, with every edit made to `entries` since `startedFrom`.
 * An amount that was cleared stays blank.
 */
export function keepAmountEdits(
  entries: Amounts,
  startedFrom: Amounts = {},
  saved: Amounts = {},
): Amounts {
  const keys = new Set([...Object.keys(entries), ...Object.keys(saved)]);
  return Object.fromEntries(
    [...keys].map((key) => [
      key,
      entries[key] === startedFrom[key] ? saved[key] : entries[key],
    ]),
  );
}

/** `keepAmountEdits` for amounts grouped by id, such as a card's balances. */
export function keepGroupedAmountEdits(
  entries: Record<string, Amounts | undefined>,
  startedFrom: Record<string, Amounts> = {},
  saved: Record<string, Amounts> = {},
): Record<string, Amounts> {
  const ids = new Set([...Object.keys(entries), ...Object.keys(saved)]);
  return Object.fromEntries(
    [...ids].map((id) => [
      id,
      keepAmountEdits(entries[id] ?? {}, startedFrom[id], saved[id]),
    ]),
  );
}
