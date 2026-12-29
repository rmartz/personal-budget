import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  reportUnreadableRecord,
  UNREADABLE_RECORDS_HEADER,
} from "@/lib/firebase/unreadable-records";
import { writeDueBillsBeforeRead } from "@/server/data/due-bills";
import { withIdentity } from "@/server/http/with-identity";

const { resolveIdentity } = vi.hoisted(() => ({ resolveIdentity: vi.fn() }));

vi.mock("@/server/auth/resolve-identity", () => ({ resolveIdentity }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/server/data/due-bills", () => ({
  writeDueBillsBeforeRead: vi.fn(),
}));

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  resolveIdentity.mockReset();
  vi.mocked(writeDueBillsBeforeRead).mockReset();
  vi.restoreAllMocks();
});

const request = new NextRequest("http://test.localhost/api/ledgers");

const readsABadRecord = withIdentity(() => {
  reportUnreadableRecord("ledger-1", new Error("bad"));
  return Response.json({ items: [] });
});

describe("withIdentity", () => {
  it("tells the client about records the handler couldn't read", async () => {
    resolveIdentity.mockResolvedValue({ uid: "uid-1" });
    const response = await readsABadRecord(request, undefined);
    expect(response.headers.get(UNREADABLE_RECORDS_HEADER)).not.toBeNull();
  });

  it("writes the due Bill payments before every GET (#1291)", async () => {
    resolveIdentity.mockResolvedValue({ uid: "uid-1" });
    await readsABadRecord(request, undefined);
    expect(writeDueBillsBeforeRead).toHaveBeenCalledWith(
      "uid-1",
      expect.any(Date),
    );
  });

  it("leaves Bill payments to the handler on any other method", async () => {
    resolveIdentity.mockResolvedValue({ uid: "uid-1" });
    await readsABadRecord(
      new NextRequest("http://test.localhost/api/ledgers", { method: "POST" }),
      undefined,
    );
    expect(writeDueBillsBeforeRead).not.toHaveBeenCalled();
  });

  it("refuses a caller who isn't signed in", async () => {
    resolveIdentity.mockResolvedValue(undefined);
    const response = await readsABadRecord(request, undefined);
    expect(response.status).toBe(401);
  });
});
