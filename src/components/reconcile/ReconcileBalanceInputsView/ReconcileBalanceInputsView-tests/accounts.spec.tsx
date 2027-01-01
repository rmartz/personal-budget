import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CURRENCY_INPUT_COPY } from "@/components/currency-input/CurrencyInput/CurrencyInput.copy";
import { ReconcileBalanceInputsView } from "@/components/reconcile/ReconcileBalanceInputsView";
import { RECONCILE_BALANCE_INPUTS_COPY } from "@/components/reconcile/ReconcileBalanceInputsView";
import {
  baseProps,
  makeAccount,
} from "@/components/reconcile/ReconcileBalanceInputsView/ReconcileBalanceInputsView-tests/fixtures";

afterEach(cleanup);

describe("ReconcileBalanceInputsView — each account renders with name and balance input", () => {
  it("shows a $ beside the balance input", () => {
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accounts={[makeAccount({ name: "Pursue Checking" })]}
      />,
    );
    expect(
      screen.getByLabelText(
        RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel({
          name: "Pursue Checking",
        }),
      ).parentElement?.textContent,
    ).toContain(CURRENCY_INPUT_COPY.prefix);
  });

  it("renders the account name", () => {
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accounts={[makeAccount({ name: "Pursue Checking" })]}
      />,
    );
    expect(screen.getByText("Pursue Checking")).toBeDefined();
  });

  it("renders a balance input for each account", () => {
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accounts={[makeAccount({ id: "acc-1", name: "Pursue Checking" })]}
      />,
    );
    expect(
      screen.getByLabelText(
        RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel({
          name: "Pursue Checking",
        }),
      ),
    ).toBeDefined();
  });

  it("pre-fills the account balance input from accountBalances prop", () => {
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accounts={[makeAccount({ id: "acc-1" })]}
        accountBalances={{ "acc-1": 4200 }}
      />,
    );
    expect(screen.getByDisplayValue("4,200.00")).toBeDefined();
  });
});

describe("ReconcileBalanceInputsView — changing an account balance input fires onAccountBalanceChange", () => {
  it("calls onAccountBalanceChange with accountId and parsed number when input changes", () => {
    const onAccountBalanceChange = vi.fn();
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accounts={[makeAccount({ id: "acc-42", name: "Savings" })]}
        onAccountBalanceChange={onAccountBalanceChange}
      />,
    );
    const input = screen.getByLabelText(
      RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel({
        name: "Savings",
      }),
    );
    fireEvent.change(input, { target: { value: "8500" } });
    expect(onAccountBalanceChange).toHaveBeenCalledWith("acc-42", 8500);
  });

  it("calls onAccountBalanceChange with undefined when input is cleared", () => {
    const onAccountBalanceChange = vi.fn();
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accounts={[makeAccount({ id: "acc-42", name: "Savings" })]}
        accountBalances={{ "acc-42": 100 }}
        onAccountBalanceChange={onAccountBalanceChange}
      />,
    );
    const input = screen.getByLabelText(
      RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel({
        name: "Savings",
      }),
    );
    fireEvent.change(input, { target: { value: "" } });
    expect(onAccountBalanceChange).toHaveBeenCalledWith("acc-42", undefined);
  });
});

describe("ReconcileBalanceInputsView — empty state", () => {
  it("shows the empty state message when there are no accounts", () => {
    render(<ReconcileBalanceInputsView {...baseProps} />);
    expect(
      screen.getByText(RECONCILE_BALANCE_INPUTS_COPY.emptyState),
    ).toBeDefined();
  });

  it("does not show the empty state message when at least one account is provided", () => {
    render(
      <ReconcileBalanceInputsView {...baseProps} accounts={[makeAccount()]} />,
    );
    expect(
      screen.queryByText(RECONCILE_BALANCE_INPUTS_COPY.emptyState),
    ).toBeNull();
  });
});

describe("ReconcileBalanceInputsView — stepping an amount", () => {
  it("changes the balance by a cent", () => {
    const onChange = vi.fn();
    render(
      <ReconcileBalanceInputsView
        {...baseProps}
        accountBalances={{ "account-1": 120 }}
        accounts={[makeAccount()]}
        onAccountBalanceChange={onChange}
      />,
    );
    fireEvent.keyDown(
      screen.getByLabelText(
        RECONCILE_BALANCE_INPUTS_COPY.accountBalanceAriaLabel({
          name: "Pursue Checking",
        }),
      ),
      { key: "ArrowUp" },
    );
    expect(onChange.mock.lastCall?.at(-1)).toBe(120.01);
  });
});
