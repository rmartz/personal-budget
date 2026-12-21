import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/client", () => ({ getClientApp: vi.fn() }));
vi.mock("firebase/database", () => ({
  get: vi.fn(),
  getDatabase: vi.fn(),
  ref: vi.fn((_db: unknown, path: string) => path),
}));

import { get } from "firebase/database";

import { assertStartingBalanceEditable } from "@/services/starting-balance-lock";

const startingBalance = {
  date: "2027-01-02",
  kind: "startingBalance" as const,
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-15T12:00:00.000Z") });
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

function storedClosed(closed: boolean) {
  vi.mocked(get).mockResolvedValue({ exists: () => closed } as never);
}

describe("assertStartingBalanceEditable", () => {
  it("allows a starting balance in an open month", async () => {
    storedClosed(false);
    await expect(
      assertStartingBalanceEditable("uid-1", startingBalance),
    ).resolves.toBeUndefined();
  });

  it("refuses one whose month the server has closed", async () => {
    storedClosed(true);
    await expect(
      assertStartingBalanceEditable("uid-1", startingBalance),
    ).rejects.toThrow("starting balance");
  });

  it("checks that month's closed snapshot", async () => {
    storedClosed(false);
    await assertStartingBalanceEditable("uid-1", startingBalance);
    expect(get).toHaveBeenCalledWith(
      "users/uid-1/reconciliations/2027-01/closed",
    );
  });

  it("reads nothing for another transaction", async () => {
    await assertStartingBalanceEditable("uid-1", {
      date: "2026-01-02",
      kind: "oneOff",
    });
    expect(get).not.toHaveBeenCalled();
  });
});
