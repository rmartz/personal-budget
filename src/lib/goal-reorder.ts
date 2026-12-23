/** A goal or budget as reordering needs it: its id and stored priority. */
export interface Ranked {
  id: string;
  priority: number;
}

/**
 * The priorities that put `movedId` where `order` shows it, among the goals
 * of one group (a ledger's open budgets, or its open goals; #1064). `order`
 * is the group's ids as the user left them, `movedId` included once.
 *
 * Only the moved one changes rank: the others keep their order, and those
 * that shared a priority still share one, so their funding split stays as it
 * was (#1019). It goes just after the rank of the item shown above it, or
 * first, so dropped inside a tie it lands after that tie. The new
 * priorities reuse the group's own priority numbers, lowest first, so
 * usually only the items between its old and new place change. A moved item
 * that shared a priority needs one more rank, numbered one past the
 * largest, so the ranks below its new place each shift down a number too.
 *
 * @returns Each item's new priority by id, or `undefined` when `order` no
 *   longer matches `group`: a different set of ids, or the others in an
 *   order their priorities don't follow (a stale view, #915).
 */
export function reorderedPriorities(
  group: readonly Ranked[],
  movedId: string,
  order: readonly string[],
): Map<string, number> | undefined {
  const byId = new Map(group.map((item) => [item.id, item]));
  const sameIds =
    order.length === group.length &&
    new Set(order).size === order.length &&
    order.every((id) => byId.has(id));
  if (!sameIds || !byId.has(movedId)) return undefined;

  const others = order
    .filter((id) => id !== movedId)
    .flatMap((id) => {
      const item = byId.get(id);
      return item === undefined ? [] : [item];
    });
  const inPriorityOrder = others.every(
    (item, index) =>
      (others[index - 1]?.priority ?? -Infinity) <= item.priority,
  );
  if (!inPriorityOrder) return undefined;

  // The others' ranks, each the ids that share one priority.
  const ranks: string[][] = [];
  others.forEach((item, index) => {
    const last = ranks[ranks.length - 1];
    if (last !== undefined && others[index - 1]?.priority === item.priority) {
      last.push(item.id);
    } else {
      ranks.push([item.id]);
    }
  });
  const shownAbove = order[order.indexOf(movedId) - 1];
  const insertAt =
    shownAbove === undefined
      ? 0
      : ranks.findIndex((rank) => rank.includes(shownAbove)) + 1;
  ranks.splice(insertAt, 0, [movedId]);

  const numbers = [...new Set(group.map((item) => item.priority))].sort(
    (a, b) => a - b,
  );
  const largest = numbers[numbers.length - 1] ?? 0;
  return new Map(
    ranks.flatMap((rank, index) =>
      rank.map((id) => [
        id,
        numbers[index] ?? largest + index - numbers.length + 1,
      ]),
    ),
  );
}

/**
 * Each item's place in its group, 1 the first, as the list's # column shows
 * it (#1064): items that share a priority share a place, and the next
 * distinct priority takes the next place, whatever the stored numbers are.
 */
export function groupRanks(group: readonly Ranked[]): Map<string, number> {
  const numbers = [...new Set(group.map((item) => item.priority))].sort(
    (a, b) => a - b,
  );
  return new Map(
    group.map((item) => [item.id, numbers.indexOf(item.priority) + 1]),
  );
}
