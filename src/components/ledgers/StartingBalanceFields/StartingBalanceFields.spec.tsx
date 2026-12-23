import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { StartingBalanceFields } from "@/components/ledgers/StartingBalanceFields/StartingBalanceFields";
import { STARTING_BALANCE_FIELDS_COPY } from "@/components/ledgers/StartingBalanceFields/StartingBalanceFields.copy";

afterEach(cleanup);

function renderFields(onCashChange = vi.fn()) {
  render(
    <StartingBalanceFields
      idPrefix="ledger"
      cash={undefined}
      invested={undefined}
      disabled={false}
      hint="Starting hint"
      onCashChange={onCashChange}
      onInvestedChange={vi.fn()}
    />,
  );
}

describe("StartingBalanceFields", () => {
  it("marks the group optional once, under one heading", () => {
    renderFields();
    expect(
      screen.getByRole("group", {
        name: optionalLabelText(STARTING_BALANCE_FIELDS_COPY.legend),
      }),
    ).toBeDefined();
  });

  it("leaves the marker off each field's own label", () => {
    renderFields();
    expect(
      screen.getByText(STARTING_BALANCE_FIELDS_COPY.investedLabel).textContent,
    ).toBe(STARTING_BALANCE_FIELDS_COPY.investedLabel);
  });

  it("shows an empty amount as a 0.00 placeholder", () => {
    renderFields();
    expect(
      screen
        .getByLabelText(STARTING_BALANCE_FIELDS_COPY.cashLabel)
        .getAttribute("placeholder"),
    ).toBe("0.00");
  });

  it("starts a ledger's stored $0 starting cash blank, as Edit ledger loads it (#1232)", () => {
    render(
      <StartingBalanceFields
        idPrefix="ledger"
        cash={0}
        invested={0}
        disabled={false}
        hint="Starting hint"
        onCashChange={vi.fn()}
        onInvestedChange={vi.fn()}
      />,
    );
    const cash = screen.getByLabelText<HTMLInputElement>(
      STARTING_BALANCE_FIELDS_COPY.cashLabel,
    );
    fireEvent.focus(cash);
    expect(cash.value).toBe("");
  });

  it("reports a typed cash amount", () => {
    const onCashChange = vi.fn();
    renderFields(onCashChange);
    fireEvent.change(
      screen.getByLabelText(STARTING_BALANCE_FIELDS_COPY.cashLabel),
      { target: { value: "250" } },
    );
    expect(onCashChange).toHaveBeenLastCalledWith(250);
  });

  it("reports a negative cash amount (#1155)", () => {
    const onCashChange = vi.fn();
    renderFields(onCashChange);
    fireEvent.change(
      screen.getByLabelText(STARTING_BALANCE_FIELDS_COPY.cashLabel),
      { target: { value: "-250" } },
    );
    expect(onCashChange).toHaveBeenLastCalledWith(-250);
  });

  it("refuses a negative invested amount", () => {
    const onInvestedChange = vi.fn();
    render(
      <StartingBalanceFields
        idPrefix="ledger"
        cash={undefined}
        invested={undefined}
        disabled={false}
        hint="Starting hint"
        onCashChange={vi.fn()}
        onInvestedChange={onInvestedChange}
      />,
    );
    fireEvent.change(
      screen.getByLabelText(STARTING_BALANCE_FIELDS_COPY.investedLabel),
      { target: { value: "-250" } },
    );
    expect(onInvestedChange).not.toHaveBeenCalled();
  });
});
