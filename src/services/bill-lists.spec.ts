import { afterEach, describe, expect, it, vi } from "vitest";

import { getBillHistory, getBills } from "@/services/bill-lists";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  vi.clearAllMocks();
});

const respond = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("getBills", () => {
  it("requests the Bills as of the browser's today", async () => {
    respond({ bills: [] });
    await getBills("2026-12-22");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/bills?postedThrough=2026-12-22",
    );
  });

  it("returns the Bills", async () => {
    respond({ bills: [{ ledgerName: "Home" }] });
    expect(await getBills("2026-12-22")).toEqual([{ ledgerName: "Home" }]);
  });

  it("throws on a failed response", async () => {
    respond({}, 500);
    await expect(getBills("2026-12-22")).rejects.toThrow("500");
  });
});

describe("getBillHistory", () => {
  it("requests the Bill by its id", async () => {
    respond({ payments: [] });
    await getBillHistory("a/b", "2026-12-22");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/bills/a%2Fb?postedThrough=2026-12-22",
    );
  });

  it("is null for a Bill that doesn't exist", async () => {
    respond({}, 404);
    expect(await getBillHistory("nope", "2026-12-22")).toBeNull();
  });

  it("throws on any other failed response", async () => {
    respond({}, 500);
    await expect(getBillHistory("rent", "2026-12-22")).rejects.toThrow("500");
  });
});
