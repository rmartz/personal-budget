import { describe, expect, it } from "vitest";

import {
  isUnclearFailure,
  RequestRefusedError,
  throwForFailedResponse,
} from "@/lib/http/request-refused-error";

function respond(status: number): Response {
  return new Response("{}", { status });
}

describe("throwForFailedResponse", () => {
  it("passes a successful response", () => {
    expect(() => {
      throwForFailedResponse(respond(201), "Adding");
    }).not.toThrow();
  });

  it.each([400, 409])("throws RequestRefusedError for %i", (status) => {
    expect(() => {
      throwForFailedResponse(respond(status), "Adding");
    }).toThrow(RequestRefusedError);
  });

  it("throws an error that isn't a refusal for a 5xx", () => {
    let thrown: unknown;
    try {
      throwForFailedResponse(respond(503), "Adding");
    } catch (error) {
      thrown = error;
    }
    expect([
      thrown instanceof Error,
      thrown instanceof RequestRefusedError,
    ]).toEqual([true, false]);
  });

  it("names the status", () => {
    expect(() => {
      throwForFailedResponse(respond(503), "Adding");
    }).toThrow("Adding failed: 503");
  });
});

describe("isUnclearFailure", () => {
  it("is false for a refusal", () => {
    expect(isUnclearFailure(new RequestRefusedError(400, "refused"))).toBe(
      false,
    );
  });

  it.each([
    ["a network error", new TypeError("Failed to fetch")],
    ["a server error", new Error("failed: 500")],
  ])("is true for %s", (_name, error) => {
    expect(isUnclearFailure(error)).toBe(true);
  });
});
