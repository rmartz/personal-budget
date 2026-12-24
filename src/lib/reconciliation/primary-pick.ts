/**
 * The account Reconcile moves money through this month (#1212): the one the
 * user pinned, or the one Reconcile picked from this month's targets.
 */
export interface PrimaryPick {
  accountId: string;
  /** Reconcile picked it from this month's targets; not pinned. */
  inferred: boolean;
}
