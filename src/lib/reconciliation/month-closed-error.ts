import { RequestRefusedError } from "@/lib/http/request-refused-error";

/**
 * A write refused because the month is closed: it has ended and is kept as
 * fixed history, so its inputs can no longer change.
 */
export class MonthClosedError extends RequestRefusedError {
  constructor(month: string) {
    super(409, `Reconciliation month ${month} is closed`);
    this.name = "MonthClosedError";
  }
}
