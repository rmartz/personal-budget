import { throwForFailedResponse } from "@/lib/http/request-refused-error";
import { fetchApi } from "@/services/api-fetch";

/**
 * Asks the server to write the Bills' due payments (`POST
 * /api/bills/due-payments`, #1291), so a Bill just saved shows its payments
 * straight away rather than at the next read.
 */
export async function writeDueBillPayments(): Promise<void> {
  const response = await fetchApi("/api/bills/due-payments", {
    method: "POST",
  });
  throwForFailedResponse(response, "Bill payments request");
}
