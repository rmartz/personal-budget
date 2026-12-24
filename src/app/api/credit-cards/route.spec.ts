import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({
  resolveIdentity: vi.fn(),
}));
vi.mock("@/server/data/existing-record", () => ({
  findExistingRecord: vi.fn(),
}));
vi.mock("@/server/data/credit-cards", () => ({
  createCreditCard: vi.fn(),
  listCreditCards: vi.fn(),
}));

import { GET, POST } from "@/app/api/credit-cards/route";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { createCreditCard, listCreditCards } from "@/server/data/credit-cards";
import { findExistingRecord } from "@/server/data/existing-record";

const URL = "http://localhost/api/credit-cards";
const rewards = { id: "rewards", name: "Rewards Card" };
const KEY = "-OaBcDeFgHiJkLmNopqr";

function postRequest(body: string): NextRequest {
  return new NextRequest(URL, { body, method: "POST" });
}

beforeEach(() => {
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(findExistingRecord).mockResolvedValue({ found: false });
  vi.mocked(createCreditCard).mockResolvedValue(rewards);
  vi.mocked(listCreditCards).mockResolvedValue([rewards]);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/credit-cards", () => {
  it("returns 401 without an identity", async () => {
    vi.mocked(resolveIdentity).mockResolvedValue(undefined);
    const response = await GET(new NextRequest(URL), undefined);
    expect(response.status).toBe(401);
  });

  it("returns the caller's cards", async () => {
    const response = await GET(new NextRequest(URL), undefined);
    expect(await response.json()).toEqual({ creditCards: [rewards] });
  });
});

describe("POST /api/credit-cards", () => {
  it.each([
    ["malformed JSON", "{"],
    ["a blank name", JSON.stringify({ name: "  " })],
    [
      "a created month that isn't YYYY-MM",
      JSON.stringify({ createdMonth: "Dec", name: "Rewards Card" }),
    ],
    [
      "a created month later than any timezone's",
      JSON.stringify({ createdMonth: "9999-12", name: "Rewards Card" }),
    ],
    [
      "a due day past the 31st",
      JSON.stringify({ dueDay: 32, name: "Rewards Card" }),
    ],
  ])("rejects %s", async (_name, body) => {
    const response = await POST(postRequest(body), undefined);
    expect(response.status).toBe(400);
  });

  it("adds the card for the caller", async () => {
    await POST(
      postRequest(JSON.stringify({ name: " Rewards Card " })),
      undefined,
    );
    expect(createCreditCard).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      { name: "Rewards Card" },
      undefined,
    );
  });

  it("adds the card with the month it was added in", async () => {
    await POST(
      postRequest(
        JSON.stringify({ createdMonth: "2026-12", name: "Rewards Card" }),
      ),
      undefined,
    );
    expect(createCreditCard).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      { createdMonth: "2026-12", name: "Rewards Card" },
      undefined,
    );
  });

  it("adds the card with its due day", async () => {
    await POST(
      postRequest(JSON.stringify({ dueDay: 12, name: "Rewards Card" })),
      undefined,
    );
    expect(createCreditCard).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      { dueDay: 12, name: "Rewards Card" },
      undefined,
    );
  });

  it("returns 201 with the new card", async () => {
    const response = await POST(
      postRequest(JSON.stringify({ name: "Rewards Card" })),
      undefined,
    );
    expect([response.status, await response.json()]).toEqual([
      201,
      { creditCard: rewards },
    ]);
  });

  it("adds the card at the key it is sent", async () => {
    await POST(
      postRequest(JSON.stringify({ id: KEY, name: "Rewards Card" })),
      undefined,
    );
    expect(createCreditCard).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      { name: "Rewards Card" },
      KEY,
    );
  });

  it("answers a retry with the card already at its key", async () => {
    vi.mocked(findExistingRecord).mockResolvedValue({
      data: { name: "Rewards Card" },
      found: true,
      key: KEY,
    });
    const response = await POST(
      postRequest(JSON.stringify({ id: KEY, name: "Rewards Card" })),
      undefined,
    );
    expect([response.status, await response.json()]).toEqual([
      200,
      { creditCard: { id: KEY, name: "Rewards Card" } },
    ]);
  });

  it("adds nothing for a retry", async () => {
    vi.mocked(findExistingRecord).mockResolvedValue({
      data: { name: "Rewards Card" },
      found: true,
      key: KEY,
    });
    await POST(
      postRequest(JSON.stringify({ id: KEY, name: "Rewards Card" })),
      undefined,
    );
    expect(createCreditCard).not.toHaveBeenCalled();
  });

  it("refuses a key that names an unreadable record", async () => {
    vi.mocked(findExistingRecord).mockResolvedValue({
      data: { name: 42 },
      found: true,
      key: KEY,
    });
    const response = await POST(
      postRequest(JSON.stringify({ id: KEY, name: "Rewards Card" })),
      undefined,
    );
    expect(response.status).toBe(409);
  });

  it("rejects a key that isn't a push key", async () => {
    const response = await POST(
      postRequest(JSON.stringify({ id: "a/b", name: "Rewards Card" })),
      undefined,
    );
    expect(response.status).toBe(400);
  });

  it("refuses a retry whose details differ", async () => {
    vi.mocked(findExistingRecord).mockResolvedValue({
      data: { name: "Rewards Card" },
      found: true,
      key: KEY,
    });
    const response = await POST(
      postRequest(JSON.stringify({ id: KEY, name: "Travel Card" })),
      undefined,
    );
    expect([response.status, await response.json()]).toEqual([
      409,
      { error: "changed" },
    ]);
  });
});
