/**
 * The word a deletion request confirms with. The API takes it in the request
 * body, and the dialog asks the user to type it.
 */
export const ACCOUNT_DELETION_CONFIRMATION = "delete";

/**
 * How the user signs in again before deleting: with their password, with
 * Google's popup, or (for any other sign-in, such as a local test user) by
 * signing out and back in.
 */
export type ReauthMethod = "google" | "password" | "sign-in-again";

/**
 * How a request to delete the account ended. `sign-in-required`: nothing was
 * deleted, and signing in again will let it through. `failed`: it may have
 * stopped part way, leaving the account locked until it is retried.
 */
export type AccountDeletionResult = "deleted" | "failed" | "sign-in-required";
