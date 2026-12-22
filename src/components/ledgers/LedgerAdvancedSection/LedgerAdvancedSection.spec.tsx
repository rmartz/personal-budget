import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LedgerAdvancedSection } from "@/components/ledgers/LedgerAdvancedSection/LedgerAdvancedSection";
import { LEDGER_ADVANCED_SECTION_COPY } from "@/components/ledgers/LedgerAdvancedSection/LedgerAdvancedSection.copy";

afterEach(cleanup);

function section(hasValue: boolean, hasError = false) {
  return (
    <LedgerAdvancedSection hasValue={hasValue} hasError={hasError}>
      <p>Inside</p>
    </LedgerAdvancedSection>
  );
}

function trigger() {
  return screen.getByRole("button", {
    name: LEDGER_ADVANCED_SECTION_COPY.title,
  });
}

describe("LedgerAdvancedSection", () => {
  it("starts collapsed", () => {
    render(section(false));
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  });

  it("opens when clicked", () => {
    render(section(false));
    fireEvent.click(trigger());
    expect(screen.getByText("Inside")).toBeDefined();
  });

  it("starts open when a field inside has a value", () => {
    render(section(true));
    expect(screen.getByText("Inside")).toBeDefined();
  });

  it("stays open when the value is cleared", () => {
    const { rerender } = render(section(true));
    rerender(section(false));
    expect(screen.getByText("Inside")).toBeDefined();
  });

  it("can be closed by hand with a value inside", () => {
    render(section(true));
    fireEvent.click(trigger());
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  });

  it("opens and stays open on an error", () => {
    const { rerender } = render(section(false));
    rerender(section(false, true));
    fireEvent.click(trigger());
    expect(screen.getByText("Inside")).toBeDefined();
  });
});
