/**
 * A new holding was added, but the current value entered with it couldn't
 * be saved as its balance for the month (#1132). Saving again saves only
 * the value: the holding is not added twice. When `monthClosed`, the month
 * has ended and no retry can enter the value.
 */
export class HoldingValueSaveError extends Error {
  readonly monthClosed: boolean;

  constructor(cause: unknown, monthClosed: boolean) {
    super("The holding's current value couldn't be saved", { cause });
    this.name = "HoldingValueSaveError";
    this.monthClosed = monthClosed;
  }
}
