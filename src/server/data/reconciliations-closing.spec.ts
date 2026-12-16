import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { closedMonthToFirebase } from "@/lib/firebase/schema/closed-months";
import {
  makeClosedMonth,
  makeReconciliation,
  toStoredReconciliation,
} from "@/lib/reconciliation/fixtures";
import {
  listOpenMonths,
  writeClosedMonth,
} from "@/server/data/reconciliations";

const get = vi.fn();
const transaction = vi.fn();
const child = vi.fn();
const ref = vi.fn();

beforeEach(() => {
  child.mockReturnValue({ transaction });
  ref.mockReturnValue({ child, get });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("listOpenMonths", () => {
  function storeMonths(records: Record<string, unknown>) {
    get.mockResolvedValue({
      exists: () => Object.keys(records).length > 0,
      val: () => records,
    });
  }

  it("returns nothing when no month has a record", async () => {
    storeMonths({});
    expect(await listOpenMonths("uid-1")).toEqual([]);
  });

  it("returns a month with no snapshot", async () => {
    storeMonths({
      "2026-10": toStoredReconciliation(
        makeReconciliation({ month: "2026-10" }),
      ),
    });
    expect((await listOpenMonths("uid-1")).map((m) => m.month)).toEqual([
      "2026-10",
    ]);
  });

  it("skips a month that has closed", async () => {
    storeMonths({
      "2026-10": toStoredReconciliation(
        makeReconciliation({ closed: makeClosedMonth(), month: "2026-10" }),
      ),
    });
    expect(await listOpenMonths("uid-1")).toEqual([]);
  });

  it("skips a malformed month, so it is never closed over", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    storeMonths({ "2026-10": { accountBalances: "oops" } });
    expect(await listOpenMonths("uid-1")).toEqual([]);
  });
});

describe("writeClosedMonth", () => {
  type Update = (current: unknown) => unknown;

  async function runUpdate(current: unknown): Promise<unknown> {
    await writeClosedMonth("uid-1", "2026-10", makeClosedMonth());
    const update = transaction.mock.lastCall?.[0] as Update;
    return update(current);
  }

  it("writes to the month's snapshot", async () => {
    await writeClosedMonth("uid-1", "2026-10", makeClosedMonth());
    expect(ref).toHaveBeenCalledWith("users/uid-1/reconciliations/2026-10");
  });

  it("writes the snapshot when there is none", async () => {
    expect(await runUpdate(null)).toEqual(
      closedMonthToFirebase(makeClosedMonth()),
    );
  });

  it("never replaces a snapshot already there", async () => {
    expect(await runUpdate({ closedAt: "2026-11-01T12:00:00.000Z" })).toBe(
      undefined,
    );
  });
});
