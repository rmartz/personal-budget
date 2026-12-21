/**
 * The API answered a request with a 4xx status: it refused the request and
 * wrote nothing. Any other failure (a network error, a timeout, a 5xx) leaves
 * it unknown whether the write happened.
 */
export class RequestRefusedError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RequestRefusedError";
    this.status = status;
  }
}

/** Throws `RequestRefusedError` for a 4xx response, a plain error for any other failure. */
export function throwForFailedResponse(response: Response, what: string): void {
  if (response.ok) return;
  const message = `${what} failed: ${String(response.status)}`;
  throw response.status >= 400 && response.status < 500
    ? new RequestRefusedError(response.status, message)
    : new Error(message);
}

/**
 * True when a failed create may still have been written, so it can only be
 * sent again unchanged under the same key (#985).
 */
export function isUnclearFailure(error: unknown): boolean {
  return !(error instanceof RequestRefusedError);
}
