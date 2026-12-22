export interface AllocationRatio {
  targetPercent: number;
}

/**
 * Returns true when the target allocation ratios across all investment
 * accounts sum to exactly 100% (within a strict floating-point tolerance:
 * the deviation must be less than 0.01, exclusive of the boundary).
 *
 * Returns false for an empty array — at least one account must be defined
 * for the allocation to be meaningful.
 */
export function validateAllocationRatios(ratios: AllocationRatio[]): boolean {
  if (ratios.length === 0) return false;
  const total = ratios.reduce(
    (sum, { targetPercent }) => sum + targetPercent,
    0,
  );
  return Math.abs(total - 100) < 0.01;
}

/** The holdings' targets added together. */
export function targetPercentTotal(ratios: AllocationRatio[]): number {
  return ratios.reduce((sum, { targetPercent }) => sum + targetPercent, 0);
}

/**
 * Each holding's target as its share of all the targets, so the shares add
 * up to 100% whatever the targets total (#1138): with targets totalling 120%,
 * a 60% target counts as 50%. Targets that already total 100% (as
 * `validateAllocationRatios` judges it) are left exactly as set, and so are
 * targets totalling 0%, which have no shares to take.
 */
export function normalizeTargets<T extends AllocationRatio>(ratios: T[]): T[] {
  const total = targetPercentTotal(ratios);
  if (total <= 0 || validateAllocationRatios(ratios)) return ratios;
  return ratios.map((ratio) => ({
    ...ratio,
    targetPercent: (ratio.targetPercent / total) * 100,
  }));
}
