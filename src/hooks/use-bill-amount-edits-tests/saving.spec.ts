import { describe, expect, it, vi } from "vitest";

import { showSaveFailureToast } from "@/components/reconcile/save-failure-toast";
import { BILL_AMOUNT_SAVE_DELAY_MS } from "@/hooks/use-bill-amount-edits";
import {
  holdNextSave,
  id,
  pause,
  renderEdits,
  sentAmounts,
  settle,
  setUpEdits,
  wait,
} from "@/hooks/use-bill-amount-edits-tests/fixtures";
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

describe("useBillAmountEdits — when it saves", () => {
  it("saves an amount in its Ledger once typing pauses", async () => {
    const { state, type } = await renderEdits();
    type(13);
    await wait(BILL_AMOUNT_SAVE_DELAY_MS - 1);
    type(131.5);
    await wait(BILL_AMOUNT_SAVE_DELAY_MS - 1);
    expect(state()).toBe("pending");
    expect(updatePaymentAmount).not.toHaveBeenCalled();
    await wait(1);
    expect(updatePaymentAmount).toHaveBeenCalledExactlyOnceWith(
      "uid-1",
      "home",
      id,
      131.5,
    );
  });

  it("saves at once on blur, and not again after the pause", async () => {
    const { blur, type } = await renderEdits();
    type(131.5);
    blur();
    expect(sentAmounts()).toEqual([131.5]);
    await pause();
    expect(sentAmounts()).toEqual([131.5]);
  });

  it("doesn't save again on blur what a pause saved", async () => {
    const { blur, type } = await renderEdits();
    // The figures don't have the saved amount yet.
    vi.mocked(getLedgerMonthFigures).mockRejectedValue(new Error("offline"));
    type(131.5);
    await pause();
    type(132);
    type(131.5);
    blur();
    await pause();
    expect(sentAmounts()).toEqual([131.5]);
  });

  it("saves an amount typed at the estimate", async () => {
    const { blur, type } = await renderEdits();
    type(120);
    blur();
    expect(sentAmounts()).toEqual([120]);
  });

  it.each([
    ["a blank amount", undefined],
    ["$0", 0],
  ])("never saves %s, and drops it on blur", async (_name, amount) => {
    const { blur, shown, type } = await renderEdits();
    type(amount);
    await pause();
    expect(shown()).toEqual({ [id]: amount });
    blur();
    expect(shown()).toEqual({});
    expect(updatePaymentAmount).not.toHaveBeenCalled();
  });

  it("saves an amount still being typed when its month is left", async () => {
    const { rerender, type } = await renderEdits();
    type(131.5);
    rerender({ month: "2027-02" });
    expect(sentAmounts()).toEqual([131.5]);
  });

  it("shows how the last amount saved when a month is left mid-save", async () => {
    const first = holdNextSave();
    const last = holdNextSave();
    const { rerender, state, type } = await renderEdits();
    type(131.5);
    await pause();
    type(140);
    rerender({ month: "2027-02" });
    first.resolve(true);
    await settle();
    expect(state()).toBe("saving");
    last.reject(new Error("offline"));
    await settle();
    expect(state()).toBe("failed");
  });

  it("saves the last amount typed when the page is left mid-save", async () => {
    const first = holdNextSave();
    const { type, unmount } = await renderEdits();
    type(131.5);
    await pause();
    type(140);
    unmount();
    expect(sentAmounts()).toEqual([131.5]);
    first.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5, 140]);
  });
});

describe("useBillAmountEdits — typing while it saves", () => {
  it("saves only the latest amount once the first is stored", async () => {
    const first = holdNextSave();
    const { blur, shown, type } = await renderEdits();
    type(131.5);
    await pause();
    type(14);
    await pause();
    type(140);
    blur();
    expect(sentAmounts()).toEqual([131.5]);
    first.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5, 140]);
    expect(shown()).toEqual({});
  });

  it("waits for the pause when typing is still going on", async () => {
    const first = holdNextSave();
    const { shown, type } = await renderEdits();
    type(131.5);
    await pause();
    type(14);
    first.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5]);
    expect(shown()).toEqual({ [id]: 14 });
    await pause();
    expect(sentAmounts()).toEqual([131.5, 14]);
  });

  it("saves a newer amount after a save that failed", async () => {
    const first = holdNextSave();
    const { blur, type } = await renderEdits();
    type(131.5);
    await pause();
    type(140);
    blur();
    first.reject(new Error("offline"));
    await settle();
    expect(sentAmounts()).toEqual([131.5, 140]);
    expect(showSaveFailureToast).not.toHaveBeenCalled();
  });

  it("shows that a save failed though its input was cleared", async () => {
    const first = holdNextSave();
    const { blur, shown, state, type } = await renderEdits();
    type(131.5);
    await pause();
    type(undefined);
    first.reject(new Error("offline"));
    await settle();
    expect(state()).toBe("failed");
    expect(showSaveFailureToast).toHaveBeenCalledOnce();
    expect(shown()).toEqual({ [id]: undefined });
    blur();
    expect(shown()).toEqual({ [id]: 131.5 });
  });

  it("puts back the amount being saved when a cleared input is left", async () => {
    const first = holdNextSave();
    const { blur, shown, type } = await renderEdits();
    type(131.5);
    await pause();
    type(undefined);
    blur();
    expect(shown()).toEqual({ [id]: 131.5 });
    first.resolve(true);
    await settle();
    expect(shown()).toEqual({});
  });
});

describe("useBillAmountEdits — coming back while a save is under way (#1337)", () => {
  it("sends the newer amount only once the older save is done", async () => {
    const older = holdNextSave();
    const first = await renderEdits();
    first.type(131.5);
    first.blur();
    first.unmount();
    const second = await renderEdits();
    second.type(150);
    second.blur();
    await settle();
    expect(sentAmounts()).toEqual([131.5]);
    older.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5, 150]);
  });

  it("sends an amount left waiting before the newer one", async () => {
    const older = holdNextSave();
    const first = await renderEdits();
    first.type(131.5);
    first.blur();
    first.type(140);
    first.unmount();
    const second = await renderEdits();
    second.type(150);
    second.blur();
    older.resolve(true);
    await settle();
    expect(sentAmounts()).toEqual([131.5, 140, 150]);
  });

  it("still sends the newer amount when the older save fails", async () => {
    const older = holdNextSave();
    const first = await renderEdits();
    first.type(131.5);
    first.blur();
    first.unmount();
    const second = await renderEdits();
    second.type(150);
    second.blur();
    older.reject(new Error("offline"));
    await settle();
    expect(sentAmounts()).toEqual([131.5, 150]);
  });
});
