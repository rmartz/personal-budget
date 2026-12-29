import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LEAVE_WARNING_COPY } from "@/components/reconcile/leave-warning.copy";
import { showSaveFailureToast } from "@/components/reconcile/save-failure-toast";
import { SAVE_FAILURE_TOAST_COPY } from "@/components/reconcile/save-failure-toast.copy";
import {
  electric,
  holdNextSave,
  id,
  renderEdits,
  sentAmounts,
  settle,
  setUpEdits,
  wait,
} from "@/hooks/use-bill-amount-edits-tests/fixtures";
import { LINK_HOLD_MS } from "@/hooks/use-hold-links-while-saving";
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

describe("useBillAmountEdits — a save that fails", () => {
  beforeEach(() => {
    vi.mocked(updatePaymentAmount).mockRejectedValueOnce(new Error("offline"));
  });

  it("keeps the amount, and saves it on a retry", async () => {
    const { blur, retry, shown, state, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(state()).toBe("failed");
    expect(shown()).toEqual({ [id]: 131.5 });
    retry();
    await settle();
    expect(sentAmounts()).toEqual([131.5, 131.5]);
    expect(shown()).toEqual({});
  });

  it("says so in a toast, with a retry that needs no row", async () => {
    const { blur, shown, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    expect(showSaveFailureToast).toHaveBeenCalledExactlyOnceWith(
      SAVE_FAILURE_TOAST_COPY.billPaymentFailed({
        day: "Jan 20",
        name: electric.name,
      }),
      expect.any(Function),
    );
    act(() => {
      vi.mocked(showSaveFailureToast).mock.lastCall?.[1]();
    });
    await settle();
    expect(shown()).toEqual({});
  });

  it("isn't sent again as the page is left", async () => {
    const { blur, type, unmount } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    unmount();
    expect(updatePaymentAmount).toHaveBeenCalledOnce();
  });
});

describe("useBillAmountEdits — leaving the page", () => {
  const confirmSpy = vi.fn<(message?: string) => boolean>(() => false);
  const followed = vi.fn();
  let link: HTMLAnchorElement;

  beforeEach(() => {
    vi.stubGlobal("confirm", confirmSpy);
    window.history.replaceState(undefined, "", "/reconcile");
    link = document.createElement("a");
    link.href = "/ledgers";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      followed();
    });
    document.body.append(link);
  });

  afterEach(() => {
    link.remove();
    vi.unstubAllGlobals();
  });

  const follow = () => {
    act(() => {
      link.click();
    });
  };

  it("saves at once for a link, then follows it", async () => {
    const saving = holdNextSave();
    const { type } = await renderEdits();
    type(131.5);
    follow();
    expect(sentAmounts()).toEqual([131.5]);
    expect(followed).not.toHaveBeenCalled();
    saving.resolve(true);
    await settle();
    expect(followed).toHaveBeenCalledOnce();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("asks when the save is slow", async () => {
    holdNextSave();
    const { type } = await renderEdits();
    type(131.5);
    follow();
    await wait(LINK_HOLD_MS);
    expect(confirmSpy).toHaveBeenCalledExactlyOnceWith(
      LEAVE_WARNING_COPY.stillSaving,
    );
  });

  it("asks after a save that failed", async () => {
    vi.mocked(updatePaymentAmount).mockRejectedValueOnce(new Error("offline"));
    const { blur, type } = await renderEdits();
    type(131.5);
    blur();
    await settle();
    follow();
    expect(confirmSpy).toHaveBeenCalledExactlyOnceWith(
      LEAVE_WARNING_COPY.unsavedEdits,
    );
  });

  it("asks before the page is closed while an amount waits", async () => {
    const { type } = await renderEdits();
    const closing = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(closing()).toBe(false);
    type(131.5);
    expect(closing()).toBe(true);
  });
});
