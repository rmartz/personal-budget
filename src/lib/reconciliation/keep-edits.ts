type Amounts = Record<string, number | undefined>;

/** An edited value: the entry if it differs from `startedFrom`, else `saved`. */
export function keepEdit<T>(
  entry: T,
  startedFrom: NoInfer<T>,
  saved: NoInfer<T>,
): T {
  return entry === startedFrom ? saved : entry;
}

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
      keepEdit(entries[key], startedFrom[key], saved[key]),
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
