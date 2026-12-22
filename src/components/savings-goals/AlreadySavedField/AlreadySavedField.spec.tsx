import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { alreadySavedError } from "@/components/savings-goals/AlreadySavedField/already-saved-error";
import { AlreadySavedField } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";

afterEach(cleanup);

function renderField(freeMoney: number, amount?: number) {
  render(
    <AlreadySavedField
      id="saved"
      amount={amount}
      freeMoney={freeMoney}
      onAmountChange={() => undefined}
    />,
  );
  return screen.getByLabelText<HTMLInputElement>(
    optionalLabelText(ALREADY_SAVED_FIELD_COPY.label),
  );
}

describe("AlreadySavedField", () => {
  it("says how much is free", () => {
    renderField(1200);
    expect(
      screen.getByText(ALREADY_SAVED_FIELD_COPY.freeHint("$1,200.00")),
    ).toBeDefined();
  });

  it("says none is free when the free money is $0", () => {
    renderField(0);
    expect(
      screen.getByText(ALREADY_SAVED_FIELD_COPY.freeHintNone),
    ).toBeDefined();
  });

  it("says none is free when the free money is below $0", () => {
    renderField(-40);
    expect(
      screen.getByText(ALREADY_SAVED_FIELD_COPY.freeHintNone),
    ).toBeDefined();
  });

  it("warns without a $0 figure when none is free", () => {
    renderField(0, 300);
    expect(screen.getByRole("status").textContent).toBe(
      ALREADY_SAVED_FIELD_COPY.overFreeWarningNone,
    );
  });

  it("stays open when nothing is free", () => {
    expect(renderField(0).disabled).toBe(false);
  });

  it("warns of more than the free money", () => {
    renderField(500, 600);
    expect(
      screen.getByText(ALREADY_SAVED_FIELD_COPY.overFreeWarning("$500.00")),
    ).toBeDefined();
  });

  it("doesn't warn within the free money", () => {
    renderField(500, 500);
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

describe("alreadySavedError", () => {
  it("allows an amount within the target", () => {
    expect(alreadySavedError(400, 1000)).toBeUndefined();
  });

  it("refuses more than the target", () => {
    expect(alreadySavedError(600, 500)).toBe(
      ALREADY_SAVED_FIELD_COPY.overTargetError,
    );
  });

  it("allows none", () => {
    expect(alreadySavedError(undefined, 500)).toBeUndefined();
  });
});
