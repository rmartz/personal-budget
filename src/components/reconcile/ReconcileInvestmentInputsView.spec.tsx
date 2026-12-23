import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AMOUNT_ASIDE_CLASS } from "@/components/reconcile/amount-row-columns";
import { ReconcileInvestmentInputsView } from "@/components/reconcile/ReconcileInvestmentInputsView";
import { RECONCILE_INVESTMENT_INPUTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileInvestmentInputsView.copy";

afterEach(cleanup);

const holdings = [{ id: "h1", name: "Total market", targetPercent: 60 }];

const baseProps = {
  holdingBalances: {},
  holdings,
  onHoldingBalanceChange: () => undefined,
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

describe("ReconcileInvestmentInputsView — an estimated holding's marker", () => {
  it("sits after its input, in the column an expense's est. uses", () => {
    render(
      <ReconcileInvestmentInputsView
        {...baseProps}
        holdingEstimates={{ h1: { amount: 7200, since: "2026-11-28" } }}
      />,
    );
    const input = screen.getByLabelText(
      COPY.holdingBalanceAriaLabel("Total market"),
    );
    const aside = input
      .closest("li")
      ?.querySelector(`[class="${AMOUNT_ASIDE_CLASS}"]`);
    expect(aside?.textContent).toContain(COPY.estimatedMarker);
  });
});

describe("ReconcileInvestmentInputsView — no traded row (#1080)", () => {
  it("has an input for each holding and nothing else", () => {
    render(<ReconcileInvestmentInputsView {...baseProps} />);
    expect(screen.getAllByRole("textbox")).toHaveLength(holdings.length);
  });

  it("leaves what was traded to the worksheet", () => {
    render(<ReconcileInvestmentInputsView {...baseProps} />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
