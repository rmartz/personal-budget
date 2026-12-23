import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReconcileInvestmentInputsView } from "@/components/reconcile/ReconcileInvestmentInputsView";
import { RECONCILE_INVESTMENT_INPUTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileInvestmentInputsView.copy";

afterEach(cleanup);

const holdings = [{ id: "h1", name: "Total market", targetPercent: 60 }];

const baseProps = {
  alreadyInvested: undefined,
  holdingBalances: {},
  holdings,
  onHoldingBalanceChange: () => undefined,
  recordedNetTraded: undefined,
};

describe("ReconcileInvestmentInputsView", () => {
  it("doesn't ask for holdings when the only one couldn't be read", () => {
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        hasUnreadableHolding
        holdings={[]}
      />,
    );
    expect(screen.queryByText(COPY.emptyState)).toBeNull();
  });

  it("marks a holding with no balance that counts at its estimate", () => {
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        holdingEstimates={{ h1: { amount: 7200, since: "2026-11-28" } }}
      />,
    );
    expect(screen.getByText(COPY.estimatedMarker)).toBeDefined();
  });

  it("shows the estimate in place of a blank balance", () => {
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        holdingEstimates={{ h1: { amount: 7200, since: "2026-11-28" } }}
      />,
    );
    const input = screen.getByLabelText<HTMLInputElement>(
      COPY.holdingBalanceAriaLabel("Total market"),
    );
    expect(input.placeholder).toBe("7,200.00");
  });

  it("doesn't mark a holding whose balance is entered", () => {
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        holdingBalances={{ h1: 7000 }}
        holdingEstimates={{ h1: { amount: 7200, since: "2026-11-28" } }}
      />,
    );
    expect(screen.queryByText(COPY.estimatedMarker)).toBeNull();
  });

  it("shows each holding's entered balance", () => {
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        holdingBalances={{ h1: 1234 }}
      />,
    );
    const input = screen.getByLabelText<HTMLInputElement>(
      COPY.holdingBalanceAriaLabel("Total market"),
    );
    expect(input.value).toBe("1,234.00");
  });

  it("reports a changed holding balance", () => {
    const onHoldingBalanceChange = vi.fn();
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        onHoldingBalanceChange={onHoldingBalanceChange}
      />,
    );
    fireEvent.change(
      screen.getByLabelText(COPY.holdingBalanceAriaLabel("Total market")),
      { target: { value: "800" } },
    );
    expect(onHoldingBalanceChange).toHaveBeenCalledWith("h1", 800);
  });

  it("steps a holding's balance by a cent", () => {
    const onChange = vi.fn();
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        holdingBalances={{ h1: 50 }}
        onHoldingBalanceChange={onChange}
      />,
    );
    fireEvent.keyDown(
      screen.getByLabelText(COPY.holdingBalanceAriaLabel("Total market")),
      { key: "ArrowUp" },
    );
    expect(onChange.mock.lastCall?.at(-1)).toBe(50.01);
  });

  it("shows the empty state when there are no holdings", () => {
    render(<ReconcileInvestmentInputsView {...baseProps} holdings={[]} />);
    expect(screen.getByText(COPY.emptyState)).toBeDefined();
  });
});

describe("ReconcileInvestmentInputsView — traded this month (#1080)", () => {
  it("has no input for what was already invested", () => {
    render(<ReconcileInvestmentInputsView {...baseProps} />);
    expect(screen.getAllByRole("textbox")).toHaveLength(holdings.length);
  });

  it("shows the recorded trades' net sale", () => {
    render(
      <ReconcileInvestmentInputsView {...baseProps} recordedNetTraded={-300} />,
    );
    expect(screen.getByText(COPY.netSold({ amount: "$300.00" }))).toBeDefined();
  });

  it("shows the recorded trades' net buy over what was entered before", () => {
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        alreadyInvested={900}
        recordedNetTraded={120}
      />,
    );
    expect(
      screen.getByText(COPY.netBought({ amount: "$120.00" })),
    ).toBeDefined();
  });

  it("shows what was entered before trades, with how to replace it", () => {
    render(
      <ReconcileInvestmentInputsView {...baseProps} alreadyInvested={250} />,
    );
    expect(screen.getByText(COPY.enteredBeforeTradesHint).textContent).toBe(
      COPY.enteredBeforeTradesHint,
    );
  });

  it("says none were recorded when there is nothing", () => {
    render(<ReconcileInvestmentInputsView {...baseProps} />);
    expect(screen.getByText(COPY.noTrades)).toBeDefined();
  });

  it("links to the Investments page to record trades", () => {
    render(<ReconcileInvestmentInputsView {...baseProps} />);
    expect(
      screen
        .getByRole("link", { name: COPY.recordTradesLink })
        .getAttribute("href"),
    ).toBe("/investments");
  });
});
