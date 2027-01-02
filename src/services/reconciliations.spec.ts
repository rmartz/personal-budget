import { afterEach, describe, expect, it, vi } from "vitest";

import {
  makeClosedMonth,
  makeReconciliation,
} from "@/lib/reconciliation/fixtures";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import {
  getReconciliation,
  getReconciliationStatus,
  patchReconciliation,
} from "@/services/reconciliations";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("getReconciliation", () => {
  it("requests the month's reconciliation", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ reconciliation: null }));
    await getReconciliation("2026-11", "2026-12-22");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/reconciliations/2026-11?postedThrough=2026-12-22",
    );
  });

  it("returns null when nothing has been entered", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ reconciliation: null }));
    expect(await getReconciliation("2026-11", "2026-12-22")).toBeNull();
  });

  it("returns the inputs with their update time as a date", async () => {
    const reconciliation = makeReconciliation();
    fetchMock.mockResolvedValue(jsonResponse({ outcome: {}, reconciliation }));
    expect(await getReconciliation("2026-11", "2026-12-22")).toEqual(
      reconciliation,
    );
  });

  it("returns each cash balance's entry time as a date (#1210)", async () => {
    const reconciliation = makeReconciliation({
      accountBalancesUpdatedAt: {
        checking: new Date("2026-11-20T09:30:00.000Z"),
      },
    });
    fetchMock.mockResolvedValue(jsonResponse({ outcome: {}, reconciliation }));
    expect(
      (await getReconciliation("2026-11", "2026-12-22"))
        ?.accountBalancesUpdatedAt,
    ).toEqual({ checking: new Date("2026-11-20T09:30:00.000Z") });
  });

  it("returns a closed month with its close time as a date", async () => {
    const reconciliation = makeReconciliation({ closed: makeClosedMonth() });
    fetchMock.mockResolvedValue(jsonResponse({ outcome: {}, reconciliation }));
    expect(await getReconciliation("2026-11", "2026-12-22")).toEqual(
      reconciliation,
    );
  });

  it("throws on a failed response", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    await expect(getReconciliation("2026-11", "2026-12-22")).rejects.toThrow(
      "500",
    );
  });
});

describe("getReconciliationStatus", () => {
  it("says whether the server has ended the month", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ hasEnded: true, reconciliation: null }),
    );
    expect(
      (await getReconciliationStatus("2026-11", "2026-12-22")).hasEnded,
    ).toBe(true);
  });

  it("returns the month's inputs with it", async () => {
    const reconciliation = makeReconciliation({ closed: makeClosedMonth() });
    fetchMock.mockResolvedValue(
      jsonResponse({ hasEnded: true, reconciliation }),
    );
    expect(
      (await getReconciliationStatus("2026-11", "2026-12-22")).reconciliation,
    ).toEqual(reconciliation);
  });
});

describe("patchReconciliation", () => {
  const updatedAt = "2026-10-31T18:00:00.000Z";

  it("sends the changed inputs to the month's endpoint", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ updatedAt }));
    await patchReconciliation("2026-10", {
      cardBalances: { rewards: { totalBalance: 5 } },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/reconciliations/2026-10", {
      body: JSON.stringify({ cardBalances: { rewards: { totalBalance: 5 } } }),
      headers: { "Content-Type": "application/json" },
      keepalive: false,
      method: "PATCH",
      signal: expect.any(AbortSignal) as AbortSignal,
    });
  });

  it("sends the user's day with a cash balance (#1352)", async () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 12, 23, 30) });
    fetchMock.mockResolvedValue(jsonResponse({ updatedAt }));
    await patchReconciliation("2026-10", { accountBalances: { a1: 5 } });
    const [, request] = fetchMock.mock.lastCall as [string, { body: string }];
    expect(JSON.parse(request.body)).toEqual({
      accountBalances: { a1: 5 },
      valuesDate: "2026-10-12",
    });
  });

  it("asks for a request that outlives the page", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ updatedAt }));
    await patchReconciliation("2026-10", {}, { keepalive: true });
    const [, request] = fetchMock.mock.lastCall as [
      string,
      { keepalive: boolean },
    ];
    expect(request.keepalive).toBe(true);
  });

  it("fails one that goes unanswered, so the next is sent (#1337)", async () => {
    const timeout = new AbortController();
    const limit = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValueOnce(timeout.signal);
    fetchMock.mockImplementationOnce(
      (_url: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(new Error("timed out"));
          });
        }),
    );
    fetchMock.mockResolvedValue(jsonResponse({ updatedAt }));
    const unanswered = patchReconciliation("2026-10", {});
    const next = patchReconciliation("2026-10", {});
    expect(limit).toHaveBeenCalledWith(30_000);
    timeout.abort();
    await expect(unanswered).rejects.toThrow("timed out");
    expect(await next).toEqual(new Date(updatedAt));
  });

  it("sends nothing if the inputs were stored by its turn", async () => {
    const storedAt = new Date("2026-10-30T18:00:00.000Z");
    expect(
      await patchReconciliation("2026-10", {}, { storedAt: () => storedAt }),
    ).toEqual(storedAt);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the update time as a date", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ updatedAt }));
    expect(await patchReconciliation("2026-10", {})).toEqual(
      new Date(updatedAt),
    );
  });

  it("throws on a failed response", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 400));
    await expect(patchReconciliation("2026-10", {})).rejects.toThrow("400");
  });

  it("throws MonthClosedError for a closed month", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "closed" }, 409));
    await expect(patchReconciliation("2026-10", {})).rejects.toBeInstanceOf(
      MonthClosedError,
    );
  });
});
