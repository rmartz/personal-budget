import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/server/data/live-month", () => ({
  deriveLiveMonth: vi.fn(),
}));
vi.mock("@/server/data/reconciliations", () => ({
  listOpenMonths: vi.fn(),
  writeClosedMonth: vi.fn(),
}));

import { Posture } from "@/lib/firebase/schema/investments";
import { reportUnreadableRecord } from "@/lib/firebase/unreadable-records";
import {
  makeBillPayment,
  makeReconciliation,
} from "@/lib/reconciliation/fixtures";
import { monthBounds } from "@/lib/reconciliation/ledger-month-figures";
import { storedEntries } from "@/lib/reconciliation/stored-entries";
import { closeEndedMonths } from "@/server/data/close-months";
import { deriveLiveMonth, type LiveMonth } from "@/server/data/live-month";
import {
  listOpenMonths,
  writeClosedMonth,
} from "@/server/data/reconciliations";
import { collectUnreadableRecords } from "@/server/unreadable-records-scope";

// November 2026 ended everywhere at 12:00 UTC on December 1st.
const NOW = new Date("2026-12-01T12:00:00.000Z");

const outcome = {
  completeness: { isComplete: false, missingAccountIds: ["a1"] },
  estimatedExpenseIds: [],
  holdingsNeeded: false,
  missingCardIds: [],
  missingHoldingIds: [],
  result: undefined,
};

const rentPayment = {
  ...makeBillPayment({ date: "2026-11-15" }),
  accountId: "a1",
  isBalanceOutdated: false,
  isPaid: false,
  isPaidByEntryDay: false,
};

// The entries come from the stored month, as deriveLiveMonth reads them.
const liveMonth: LiveMonth = {
  bills: { payments: [rentPayment] },
  entries: storedEntries(makeReconciliation({ month: "2026-12" })),
  hasCashAccounts: true,
  holdingEstimates: {},
  holdings: [],
  inputs: undefined,
  ledgerFigures: [],
  outcome,
  posture: Posture.Aggressive,
  setup: {
    accounts: [],
    cards: [{ id: "card-a", name: "Rewards Card" }],
  },
};

beforeEach(() => {
  vi.mocked(listOpenMonths).mockResolvedValue([
    makeReconciliation({ month: "2026-11" }),
    makeReconciliation({ month: "2026-12" }),
  ]);
  vi.mocked(deriveLiveMonth).mockResolvedValue(liveMonth);
  vi.mocked(writeClosedMonth).mockResolvedValue();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("closeEndedMonths", () => {
  it("works out an ended month with today's setup", async () => {
    await closeEndedMonths("uid-1", NOW);
    expect(deriveLiveMonth).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "2026-11",
      monthBounds("2026-11"),
      // The server's day, UTC−12's, when no browser asked (#1157).
      "2026-12-01",
    );
  });

  it("closes only the months that have ended", async () => {
    await closeEndedMonths("uid-1", NOW);
    expect(
      vi.mocked(writeClosedMonth).mock.calls.map(([, month]) => month),
    ).toEqual(["2026-11"]);
  });

  it("keeps the outcome it worked out", async () => {
    await closeEndedMonths("uid-1", NOW);
    expect(vi.mocked(writeClosedMonth).mock.lastCall?.[2].outcome).toEqual(
      outcome,
    );
  });

  it("keeps the posture it worked out", async () => {
    await closeEndedMonths("uid-1", NOW);
    expect(vi.mocked(writeClosedMonth).mock.lastCall?.[2].posture).toBe(
      Posture.Aggressive,
    );
  });

  it("keeps the month's own inputs", async () => {
    await closeEndedMonths("uid-1", NOW);
    expect(vi.mocked(writeClosedMonth).mock.lastCall?.[2].cards).toEqual([
      {
        id: "card-a",
        name: "Rewards Card",
        statementBalance: 480,
        totalBalance: 730,
      },
    ]);
  });

  it("keeps the month's Bill payments, by their Ledger (#1291)", async () => {
    await closeEndedMonths("uid-1", NOW);
    expect(vi.mocked(writeClosedMonth).mock.lastCall?.[2].expenses).toEqual([
      expect.objectContaining({
        billId: rentPayment.billId,
        dueOn: "2026-11-15",
        id: rentPayment.id,
        ledgerId: rentPayment.ledgerId,
      }),
    ]);
  });

  it("stamps the snapshot with the time it closed", async () => {
    await closeEndedMonths("uid-1", NOW);
    expect(vi.mocked(writeClosedMonth).mock.lastCall?.[2].closedAt).toBe(NOW);
  });

  it("closes nothing before a month has ended everywhere", async () => {
    await closeEndedMonths("uid-1", new Date("2026-12-01T11:59:00.000Z"));
    expect(writeClosedMonth).not.toHaveBeenCalled();
  });

  describe("when a record a month is worked out from can't be read", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      vi.mocked(deriveLiveMonth).mockImplementationOnce(() => {
        reportUnreadableRecord("bill-1", new Error("bad shape"));
        return Promise.resolve(liveMonth);
      });
    });

    it("leaves the month open", async () => {
      await closeEndedMonths("uid-1", NOW);
      expect(writeClosedMonth).not.toHaveBeenCalled();
    });

    it("closes it on a later read, once the record can be read", async () => {
      await closeEndedMonths("uid-1", NOW);
      await closeEndedMonths("uid-1", NOW);
      expect(writeClosedMonth).toHaveBeenCalledOnce();
    });

    it("still names the record in the request it runs in", async () => {
      const { keys } = await collectUnreadableRecords("uid-1", () =>
        closeEndedMonths("uid-1", NOW),
      );
      expect([...keys]).toEqual(["bill-1"]);
    });
  });

  describe("when one month can't close", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(listOpenMonths).mockResolvedValue([
        makeReconciliation({ month: "2026-10" }),
        makeReconciliation({ month: "2026-11" }),
      ]);
      vi.mocked(writeClosedMonth).mockImplementation((_uid, month) =>
        month === "2026-10"
          ? Promise.reject(new Error("write refused"))
          : Promise.resolve(),
      );
    });

    it("doesn't fail the read it runs before", async () => {
      await expect(closeEndedMonths("uid-1", NOW)).resolves.toBeUndefined();
    });

    it("still closes the others", async () => {
      await closeEndedMonths("uid-1", NOW);
      expect(writeClosedMonth).toHaveBeenCalledWith(
        "uid-1",
        "2026-11",
        expect.anything(),
      );
    });
  });

  describe("when the months can't be listed", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(listOpenMonths).mockRejectedValue(new Error("read refused"));
    });

    it("doesn't fail the read it runs before", async () => {
      await expect(closeEndedMonths("uid-1", NOW)).resolves.toBeUndefined();
    });
  });
});
