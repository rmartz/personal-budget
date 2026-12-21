import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDatabase: vi.fn(),
}));

import { getAdminDatabase } from "@/lib/firebase/admin";
import { updateLedger } from "@/server/data/ledger-update";

const child = vi.fn();
const get = vi.fn();
const set = vi.fn();
const update = vi.fn();
const push = vi.fn();
const ref = vi.fn();

const refObject = { child, get, set, update, push };

beforeEach(() => {
  child.mockReturnValue(refObject);
  ref.mockReturnValue(refObject);
  push.mockReturnValue({ key: "generated-id" });
  vi.mocked(getAdminDatabase).mockReturnValue({ ref } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("updateLedger", () => {
  function storeLedger(data: Record<string, unknown>) {
    get.mockResolvedValue({ exists: () => true, val: () => data });
  }

  it("writes only the provided fields", async () => {
    await updateLedger("uid-1", "ledger-a", { name: "New" });
    expect(child).toHaveBeenCalledWith("budgetLedgers/ledger-a");
    expect(update).toHaveBeenCalledWith({ name: "New" });
  });

  // The starting balance's lock (#849) covers only that deposit: the ledger
  // itself stays editable once its creation month has closed.
  describe("after the month its starting balance is dated in has closed", () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: new Date("2027-02-15T12:00:00.000Z") });
      storeLedger({ name: "Travel" });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("still renames the ledger", async () => {
      await updateLedger("uid-1", "ledger-a", { name: "Trips" });
      expect(update).toHaveBeenCalledWith({ name: "Trips" });
    });

    it("still changes its cash cap", async () => {
      await updateLedger("uid-1", "ledger-a", {
        cashCap: 500,
        changedOn: "2027-02-15",
      });
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ cashCap: 500 }),
      );
    });
  });

  it("records the replaced cap under the day of the change", async () => {
    storeLedger({ name: "Savings", cashCap: 200 });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 500,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 500,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("refuses to change the cap of a ledger it can't read", async () => {
    storeLedger({ name: 7, cashCap: 200 });
    await expect(
      updateLedger("uid-1", "ledger-a", {
        cashCap: 500,
        changedOn: "2026-03-05",
      }),
    ).rejects.toThrow("can't be read");
    expect(update).not.toHaveBeenCalled();
  });

  it("records a removed cap's predecessor and clears the cap with null", async () => {
    storeLedger({ name: "Savings", cashCap: 200 });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: null,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: null,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("records an added cap's predecessor as no cap", async () => {
    storeLedger({ name: "Savings" });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 500,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 500,
      "priorSettings/2026-03-05": { cashCap: false },
    });
  });

  it("records nothing when the cap is unchanged", async () => {
    storeLedger({ name: "Savings", cashCap: 200 });
    await updateLedger("uid-1", "ledger-a", {
      name: "Renamed",
      cashCap: 200,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({ name: "Renamed", cashCap: 200 });
  });

  it("keeps the cap from before the day's first change", async () => {
    storeLedger({
      name: "Savings",
      cashCap: 500,
      priorSettings: { "2026-03-05": { cashCap: 200 } },
    });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 800,
      changedOn: "2026-03-05",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 800,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("records a change dated before a recorded one under that change", async () => {
    storeLedger({
      name: "Savings",
      cashCap: 500,
      priorSettings: { "2026-03-05": { cashCap: 200 } },
    });
    await updateLedger("uid-1", "ledger-a", {
      cashCap: 800,
      changedOn: "2026-03-04",
    });
    expect(update).toHaveBeenCalledWith({
      cashCap: 800,
      "priorSettings/2026-03-05": { cashCap: 200 },
    });
  });

  it("refuses a cap change without the day it is made", async () => {
    await expect(
      updateLedger("uid-1", "ledger-a", { cashCap: 500 }),
    ).rejects.toThrow("changedOn");
  });
});
