import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  RECONCILE_BALANCE_INPUTS_COPY as COPY,
  ReconcileBalanceInputsView,
} from "@/components/reconcile/ReconcileBalanceInputsView";
import {
  baseProps,
  makeAccount,
} from "@/components/reconcile/ReconcileBalanceInputsView/ReconcileBalanceInputsView-tests/fixtures";

afterEach(cleanup);

const NAME = "Thrift Checking";

function renderEntered(
  enteredOn: Record<string, string>,
  accountBalances: Record<string, number> = { thrift: 2500 },
) {
  const onReenter = vi.fn();
  render(
    <ReconcileBalanceInputsView
      {...baseProps}
      accountBalances={accountBalances}
      accounts={[makeAccount({ id: "thrift", name: NAME })]}
      enteredOn={enteredOn}
      onAccountBalanceReenter={onReenter}
      today="2026-12-10"
    />,
  );
  return onReenter;
}

const stillCorrect = () =>
  screen.queryByRole("button", {
    name: COPY.stillCorrectAriaLabel({ name: NAME }),
  });

describe("ReconcileBalanceInputsView — the entry day (#1352)", () => {
  it("says which day a balance was entered", () => {
    renderEntered({ thrift: "2026-12-01" });
    expect(screen.getByText(COPY.enteredOn({ day: "Dec 1" }))).toBeDefined();
  });

  it("enters an earlier balance again as it is", () => {
    const onReenter = renderEntered({ thrift: "2026-12-01" });
    fireEvent.click(stillCorrect()!);
    expect(onReenter).toHaveBeenCalledExactlyOnceWith("thrift");
  });

  it("keeps the focus on its line, as the button then goes", () => {
    renderEntered({ thrift: "2026-12-01" });
    fireEvent.click(stillCorrect()!);
    expect(document.activeElement?.textContent).toContain(
      COPY.enteredOn({ day: "Dec 1" }),
    );
    expect(document.activeElement?.tagName).toBe("P");
  });

  it("offers nothing for a balance entered today", () => {
    renderEntered({ thrift: "2026-12-10" });
    expect(screen.getByText(COPY.enteredToday)).toBeDefined();
    expect(stillCorrect()).toBeNull();
  });

  it("still offers it when the day isn't known", () => {
    renderEntered({});
    expect(stillCorrect()).not.toBeNull();
  });

  it("offers nothing for a blank balance", () => {
    renderEntered({ thrift: "2026-12-01" }, {});
    expect(screen.getByText(COPY.notEntered)).toBeDefined();
    expect(stillCorrect()).toBeNull();
  });
});
