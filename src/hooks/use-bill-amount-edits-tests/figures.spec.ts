import { describe, expect, it, vi } from "vitest";

import {
  electric,
  id,
  pause,
  renderEdits,
  settle,
  setUpEdits,
  wait,
} from "@/hooks/use-bill-amount-edits-tests/fixtures";
import { SAVED_MARK_MS } from "@/lib/reconciliation/input-draft-store";
import type { LedgersInMonth } from "@/lib/reconciliation/ledgers-in-month";
import { getLedgerMonthFigures } from "@/services/ledger-figures";
import { updatePaymentAmount } from "@/services/payment-amount";

vi.mock("@/components/reconcile/save-failure-toast", () => ({
  dismissSaveFailureToast: vi.fn(),
  showSaveFailureToast: vi.fn(),
}));
vi.mock("@/services/ledger-figures", () => ({
  getLedgerMonthFigures: vi.fn(),
}));
vi.mock("@/services/payment-amount", () => ({
  updatePaymentAmount: vi.fn(),
}));

setUpEdits();

describe("useBillAmountEdits — once saved", () => {
  it("reads the figures while focus is still in the input", async () => {
    const { shown, state, type } = await renderEdits();
    type(131.5);
    await pause();
    expect(state()).toBe("saved");
    expect(getLedgerMonthFigures).toHaveBeenCalled();
    expect(shown()).toEqual({});
  });

  it("reads them after a save that fails too", async () => {
    vi.mocked(updatePaymentAmount)
      .mockResolvedValueOnce(true)
      .mockRejectedValueOnce(new Error("offline"));
    const { blur, state, type } = await renderEdits();
    type(131.5);
    await pause();
    type(140);
    blur();
    await settle();
    expect(state()).toBe("failed");
    expect(getLedgerMonthFigures).toHaveBeenCalled();
  });

  it("reads them again when the month is left with focus still in", async () => {
    const { rerender, type } = await renderEdits();
    type(131.5);
    rerender({ month: "2027-02" });
    await settle();
    expect(getLedgerMonthFigures).toHaveBeenLastCalledWith(
      "2027-02",
      "2027-01-15",
    );
  });

  it("keeps the saved amount until the figures can be read", async () => {
    vi.mocked(getLedgerMonthFigures).mockRejectedValue(new Error("offline"));
    const { blur, client, shown, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(shown()).toEqual({ [id]: 131.5 });
    vi.mocked(getLedgerMonthFigures).mockResolvedValue({
      billPayments: [{ ...electric, amount: 131.5 }],
      ledgers: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
    void client.refetchQueries({ queryKey: ["ledger-figures"] });
    await settle();
    expect(shown()).toEqual({});
  });

  it("shows that it saved for as long as a balance does", async () => {
    const { blur, state, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    await wait(SAVED_MARK_MS - 20);
    expect(state()).toBe("saved");
    await wait(20);
    expect(state()).toBeUndefined();
  });

  it("keeps an amount typed while the figures are read", async () => {
    const reading = Promise.withResolvers<LedgersInMonth>();
    const { blur, shown, type } = await renderEdits();
    vi.mocked(getLedgerMonthFigures).mockReturnValue(reading.promise);
    type(131.5);
    blur();
    await settle();
    type(140);
    reading.resolve({
      billPayments: [electric],
      ledgers: [],
      nearbyBillPayments: [],
      scheduledCash: {},
      scheduledDeposits: 0,
      scheduledToInvest: 0,
    });
    await settle();
    expect(shown()).toEqual({ [id]: 140 });
  });

  it("drops the edit of a payment that has gone", async () => {
    vi.mocked(updatePaymentAmount).mockResolvedValueOnce(false);
    const { blur, shown, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(shown()).toEqual({});
  });

  it("never shows that a payment that has gone was saved (#1338)", async () => {
    vi.mocked(updatePaymentAmount).mockResolvedValueOnce(false);
    const { blur, state, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(state()).toBeUndefined();
  });

  it("drops the mark of an earlier save once the payment has gone (#1338)", async () => {
    vi.mocked(updatePaymentAmount)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const { blur, state, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    type(140);
    blur();
    await settle();
    expect(state()).toBeUndefined();
  });
});
