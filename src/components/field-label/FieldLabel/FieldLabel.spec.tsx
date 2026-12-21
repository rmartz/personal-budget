import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { FieldLabel } from "@/components/field-label/FieldLabel/FieldLabel";
import { optionalLabelText } from "@/components/field-label/FieldLabel/optional-label-text";

afterEach(cleanup);

describe("FieldLabel", () => {
  it("follows an optional field's label with the optional marker", () => {
    render(
      <FieldLabel htmlFor="notes" optional>
        Notes
      </FieldLabel>,
    );
    expect(screen.getByText("Notes").textContent).toBe(
      optionalLabelText("Notes"),
    );
  });

  it("shows no marker on a required field's label", () => {
    render(<FieldLabel htmlFor="amount">Amount</FieldLabel>);
    expect(screen.getByText("Amount").textContent).toBe("Amount");
  });
});
