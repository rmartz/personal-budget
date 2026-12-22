import type { Query, QueryKey } from "@tanstack/react-query";

/**
 * A query's `placeholderData` for a read keyed by the posted-through day
 * last (#1157): when only the day has moved on, at midnight, the previous
 * day's figures stay on screen while the new day's load, instead of a
 * loading state. When anything else in the key changed (another user or
 * month), there is no placeholder, so no other figures are ever shown.
 */
export function keepAcrossDays<T>(key: QueryKey) {
  return (
    previous: T | undefined,
    previousQuery: Query<T, Error, T> | undefined,
  ): T | undefined => {
    const previousKey = previousQuery?.queryKey;
    return previousKey?.length === key.length &&
      key.slice(0, -1).every((part, i) => part === previousKey[i])
      ? previous
      : undefined;
  };
}
