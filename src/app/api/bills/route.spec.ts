import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/resolve-identity", () => ({ resolveIdentity: vi.fn() }));
vi.mock("@/server/data/due-bills", () => ({
  writeDueBillsBeforeRead: vi.fn(),
}));
vi.mock("@/server/data/bills", () => ({
  getBillHistory: vi.fn(),
  listBills: vi.fn(),
}));

import { GET as getOne } from "@/app/api/bills/[id]/route";
import { GET } from "@/app/api/bills/route";
import { resolveIdentity } from "@/server/auth/resolve-identity";
import { getBillHistory, listBills } from "@/server/data/bills";

const TODAY = "2026-12-22";
const QUERY = `?postedThrough=${TODAY}`;
const rent = { bill: { id: "rent" }, ledgerName: "Home" };

const list = (query = QUERY) =>
  GET(new NextRequest(`http://localhost/api/bills${query}`), undefined);
const one = (id: string, query = QUERY) =>
  getOne(new NextRequest(`http://localhost/api/bills/${id}${query}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date("2026-12-22T18:00:00.000Z"),
    toFake: ["Date"],
  });
  vi.mocked(resolveIdentity).mockResolvedValue({ uid: "uid-1" });
  vi.mocked(listBills).mockResolvedValue([rent] as never);
  vi.mocked(getBillHistory).mockResolvedValue(rent as never);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("GET /api/bills", () => {
  it("returns the caller's Bills", async () => {
    expect(await (await list()).json()).toEqual({ bills: [rent] });
  });

  it("reads them as of the browser's day", async () => {
    await list();
    expect(listBills).toHaveBeenCalledExactlyOnceWith("uid-1", TODAY);
  });

  it("refuses a malformed day", async () => {
    expect((await list("?postedThrough=soon")).status).toBe(400);
  });

  it("refuses a caller who isn't signed in", async () => {
    vi.mocked(resolveIdentity).mockResolvedValue(undefined);
    expect((await list()).status).toBe(401);
  });
});

describe("GET /api/bills/{id}", () => {
  it("returns the caller's Bill", async () => {
    expect(await (await one("rent")).json()).toEqual(rent);
  });

  it("reads it as of the browser's day", async () => {
    await one("rent");
    expect(getBillHistory).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "rent",
      TODAY,
    );
  });

  it("is a 404 for a Bill that doesn't exist", async () => {
    vi.mocked(getBillHistory).mockResolvedValue(undefined);
    expect((await one("nope")).status).toBe(404);
  });

  it("refuses a malformed day", async () => {
    expect((await one("rent", "?postedThrough=soon")).status).toBe(400);
  });
});
