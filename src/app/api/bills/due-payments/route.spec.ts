import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({ resolveIdentity: vi.fn() }));
vi.mock("@/server/data/due-bills", () => ({
  writeDueBills: vi.fn(),
  writeDueBillsBeforeRead: vi.fn(),
}));

import { POST } from "@/app/api/bills/due-payments/route";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { writeDueBills } from "@/server/data/due-bills";

// Jan 1 has begun in UTC+10, while it is still Dec 31 in UTC-12.
const now = new Date("2027-01-01T05:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ now });
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("POST /api/bills/due-payments", () => {
  it("writes from the latest day it is anywhere", async () => {
    const response = await POST(
      new NextRequest("http://test.localhost/api/bills/due-payments", {
        method: "POST",
      }),
      undefined,
    );
    expect(response.status).toBe(204);
    expect(writeDueBills).toHaveBeenCalledWith("uid-1", "2027-01-01", now);
  });
});
