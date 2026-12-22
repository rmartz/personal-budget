import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel/optional-label-text";
import { FieldLegend } from "@/components/field-label/FieldLegend/FieldLegend";

afterEach(cleanup);

describe("FieldLegend", () => {
  it("names its group, followed by the optional marker", () => {
    render(
      <fieldset>
        <FieldLegend optional>Balances</FieldLegend>
      </fieldset>,
    );
    expect(
      screen.getByRole("group", { name: optionalLabelText("Balances") }),
    ).toBeDefined();
  });

  it("shows no marker on a required group", () => {
    render(
      <fieldset>
        <FieldLegend>Balances</FieldLegend>
      </fieldset>,
    );
    expect(screen.getByRole("group", { name: "Balances" })).toBeDefined();
  });
});
