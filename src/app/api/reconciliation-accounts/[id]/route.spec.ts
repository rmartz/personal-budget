import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({
  resolveIdentity: vi.fn(),
}));
vi.mock("@/server/data/reconciliation-account-changes", () => ({
  deleteReconciliationAccount: vi.fn(),
  updateReconciliationAccount: vi.fn(),
}));

import { DELETE, PATCH } from "@/app/api/reconciliation-accounts/[id]/route";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import {
  deleteReconciliationAccount,
  updateReconciliationAccount,
} from "@/server/data/reconciliation-account-changes";

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

function makeRequest(method: string, body?: string): NextRequest {
  return new NextRequest(
    "http://localhost/api/reconciliation-accounts/checking",
    { body, method },
  );
}

const EDIT = {
  name: "Pursue Checking",
  targetFloat: 500,
  tier: ReconciliationAccountTier.Reserve,
};

beforeEach(() => {
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(updateReconciliationAccount).mockResolvedValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/reconciliation-accounts/[id]", () => {
  it("returns 401 without an identity", async () => {
    vi.mocked(resolveIdentity).mockResolvedValue(undefined);
    const response = await PATCH(
      makeRequest("PATCH", JSON.stringify(EDIT)),
      context("checking"),
    );
    expect(response.status).toBe(401);
  });

  it.each([
    ["an id that is not a legal key", "a/b", JSON.stringify(EDIT)],
    ["malformed JSON", "checking", "{"],
    ["a blank name", "checking", JSON.stringify({ ...EDIT, name: " " })],
    ["an unknown tier", "checking", JSON.stringify({ ...EDIT, tier: "x" })],
    [
      "a negative reserve",
      "checking",
      JSON.stringify({ ...EDIT, targetFloat: -1 }),
    ],
    ["an unknown field", "checking", JSON.stringify({ ...EDIT, extra: 1 })],
  ])("rejects %s", async (_name, id, body) => {
    const response = await PATCH(makeRequest("PATCH", body), context(id));
    expect(response.status).toBe(400);
  });

  it("returns 404 for an account that does not exist", async () => {
    vi.mocked(updateReconciliationAccount).mockResolvedValue(false);
    const response = await PATCH(
      makeRequest("PATCH", JSON.stringify(EDIT)),
      context("checking"),
    );
    expect(response.status).toBe(404);
  });

  it("updates the caller's account", async () => {
    await PATCH(
      makeRequest("PATCH", JSON.stringify(EDIT)),
      context("checking"),
    );
    expect(updateReconciliationAccount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "checking",
      EDIT,
    );
  });
});

describe("DELETE /api/reconciliation-accounts/[id]", () => {
  it("rejects an id that is not a legal key", async () => {
    const response = await DELETE(makeRequest("DELETE"), context("a/b"));
    expect(response.status).toBe(400);
  });

  it("deletes the caller's account", async () => {
    const response = await DELETE(makeRequest("DELETE"), context("checking"));
    expect(response.status).toBe(204);
    expect(deleteReconciliationAccount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "checking",
    );
  });
});
