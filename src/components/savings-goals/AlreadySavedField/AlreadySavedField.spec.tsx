import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { alreadySavedError } from "@/components/savings-goals/AlreadySavedField/already-saved-error";
import { AlreadySavedField } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";

afterEach(cleanup);

function renderField(freeMoney: number) {
  render(
    <AlreadySavedField
      id="saved"
      amount={undefined}
      freeMoney={freeMoney}
      onAmountChange={() => undefined}
    />,
  );
  return screen.getByLabelText<HTMLInputElement>(
    ALREADY_SAVED_FIELD_COPY.label,
  );
}

describe("AlreadySavedField", () => {
  it("says how much is free", () => {
    renderField(1200);
    expect(
      screen.getByText(ALREADY_SAVED_FIELD_COPY.freeHint("$1,200.00")),
    ).toBeDefined();
  });

  it("is disabled when nothing is free", () => {
    expect(renderField(0).disabled).toBe(true);
  });
});

describe("alreadySavedError", () => {
  it("allows an amount within the free money and the target", () => {
    expect(alreadySavedError(400, 1000, 500)).toBeUndefined();
  });

  it("refuses more than the free money", () => {
    expect(alreadySavedError(600, 1000, 500)).toBe(
      ALREADY_SAVED_FIELD_COPY.overFreeError("$500.00"),
    );
  });

  it("refuses more than the target", () => {
    expect(alreadySavedError(600, 500, 900)).toBe(
      ALREADY_SAVED_FIELD_COPY.overTargetError,
    );
  });

  it("allows none", () => {
    expect(alreadySavedError(undefined, 500, 0)).toBeUndefined();
  });
});
