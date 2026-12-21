import type {
  CreateCreditCardInput,
  CreateCreditCardRequest,
  CreditCardInput,
} from "@/lib/credit-cards/schema";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { throwForFailedResponse } from "@/lib/http/request-refused-error";
import { fetchApi } from "@/services/api-fetch";

/**
 * Client access to credit cards through `/api/credit-cards`. The user is
 * derived server-side from the session cookie.
 */

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetchApi(`/api/credit-cards${path}`, init);
  throwForFailedResponse(response, "Credit card request");
  return response;
}

function jsonInit(
  method: string,
  body: CreateCreditCardRequest | CreditCardInput,
): RequestInit {
  return {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method,
  };
}

function cardPath(id: string): string {
  return `/${encodeURIComponent(id)}`;
}

export async function getCreditCards(): Promise<CreditCard[]> {
  const response = await request("");
  const { creditCards } = (await response.json()) as {
    creditCards: CreditCard[];
  };
  return creditCards;
}

/**
 * Adds the card at `key`, the key its dialog made (`useRecordKey`). Sent again
 * with the same key, the API answers with the card already there instead of
 * adding another.
 */
export async function createCreditCard(
  input: CreateCreditCardInput,
  key: string,
): Promise<void> {
  await request("", jsonInit("POST", { ...input, id: key }));
}

export async function updateCreditCard(
  id: string,
  input: CreditCardInput,
): Promise<void> {
  await request(cardPath(id), jsonInit("PATCH", input));
}

/** Deletes the card; expenses charged to it move back to Short-term. */
export async function deleteCreditCard(id: string): Promise<void> {
  await request(cardPath(id), { method: "DELETE" });
}
