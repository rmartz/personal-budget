/**
 * A new holding was added, but the current value entered with it couldn't
 * be saved as its balance for the month (#1132). Saving again saves only
 * the value: the holding is not added twice.
 */
export class HoldingValueSaveError extends Error {
  constructor(cause: unknown) {
    super("The holding's current value couldn't be saved", { cause });
    this.name = "HoldingValueSaveError";
  }
}
