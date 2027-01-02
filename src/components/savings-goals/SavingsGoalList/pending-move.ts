import { reorderedPriorities } from "@/lib/goal-reorder";

/**
 * `items` by priority. Among those that share one, the rows `isShown` keeps
 * come first, so a row dropped above them never lands after a hidden one.
 */
export function byPriority<T extends { priority: number }>(
  items: T[],
  isShown: (item: T) => boolean = () => true,
): T[] {
  return [...items].sort(
    (a, b) =>
      a.priority - b.priority || Number(isShown(b)) - Number(isShown(a)),
  );
}

/** A move still saving: the dropped id and its group's order (#864). */
export interface PendingMove {
  movedId: string;
  order: readonly string[];
}

/**
 * `items` with the priorities `pending` will save, when it moves one of
 * them, so the rows and their numbers show the result before it lands.
 */
export function withPendingMove<T extends { id: string; priority: number }>(
  items: T[],
  pending: PendingMove | undefined,
): T[] {
  const priorities =
    pending === undefined
      ? undefined
      : reorderedPriorities(items, pending.movedId, pending.order);
  return priorities === undefined
    ? items
    : items.map((item) => ({
        ...item,
        priority: priorities.get(item.id) ?? item.priority,
      }));
}
