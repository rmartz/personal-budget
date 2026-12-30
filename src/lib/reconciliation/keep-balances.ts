/** One account in a tier's pool, in whole cents. */
export interface PoolMember {
  accountId: string;
  /** Its balance after the trade it settles, if any. */
  balance: number;
  /** The part of `floor` for Bills due before the month. It goes last. */
  early?: number;
  /** What it must hold: its float and the bills it pays or holds. */
  floor: number;
  name: string;
}

/** The accounts that share one tier's target, in whole cents. */
export interface BalancePool {
  /** Takes the pool's shortfall when it holds less than its target. */
  anchorId: string;
  members: PoolMember[];
  target: number;
}

const byName = (a: PoolMember, b: PoolMember) =>
  a.name.localeCompare(b.name) || a.accountId.localeCompare(b.accountId);

/**
 * Splits each pool's target over its accounts so that money moves only when
 * the pool's total must change. Each account starts at its balance, raised to
 * its floor. A pool holding less than its target puts the shortfall on its
 * anchor. A pool holding more gives the excess one account at a time, largest
 * balance first, each down to its floor; in a gap month, when the floors are
 * more than the target, it then takes the floors, highest first, each down to
 * what its early Bills need (#1360), and only then those, down to zero.
 */
export function keepBalances(pools: BalancePool[]): Map<string, number> {
  const targets = new Map<string, number>();
  for (const { anchorId, members, target } of pools) {
    const start = new Map(
      members.map((m) => [m.accountId, Math.max(m.balance, m.floor, 0)]),
    );
    let excess = [...start.values()].reduce((sum, c) => sum + c, 0) - target;
    if (excess < 0) {
      start.set(anchorId, (start.get(anchorId) ?? 0) - excess);
      excess = 0;
    }
    const byFloor = members.toSorted(
      (a, b) => b.floor - a.floor || byName(a, b),
    );
    const passes: [PoolMember[], (m: PoolMember) => number][] = [
      [
        members.toSorted((a, b) => b.balance - a.balance || byName(a, b)),
        (m) => m.floor,
      ],
      [byFloor, ({ early = 0 }) => early],
      [byFloor, () => 0],
    ];
    for (const [order, lowest] of passes) {
      for (const member of order) {
        if (excess <= 0) break;
        const cents = start.get(member.accountId) ?? 0;
        const taken = Math.min(excess, Math.max(0, cents - lowest(member)));
        start.set(member.accountId, cents - taken);
        excess -= taken;
      }
    }
    for (const [id, cents] of start) targets.set(id, cents);
  }
  return targets;
}
