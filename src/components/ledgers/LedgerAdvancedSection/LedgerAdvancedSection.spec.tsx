import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LedgerAdvancedSection } from "@/components/ledgers/LedgerAdvancedSection/LedgerAdvancedSection";
import { LEDGER_ADVANCED_SECTION_COPY } from "@/components/ledgers/LedgerAdvancedSection/LedgerAdvancedSection.copy";

afterEach(cleanup);

function renderSection(hasContent: boolean) {
  render(
    <LedgerAdvancedSection hasContent={hasContent}>
      <p>Inside</p>
    </LedgerAdvancedSection>,
  );
  return screen.getByRole("button", {
    name: LEDGER_ADVANCED_SECTION_COPY.title,
  });
}

describe("LedgerAdvancedSection", () => {
  it("starts collapsed", () => {
    expect(renderSection(false).getAttribute("aria-expanded")).toBe("false");
  });

  it("opens when clicked", () => {
    const trigger = renderSection(false);
    fireEvent.click(trigger);
    expect(screen.getByText("Inside")).toBeDefined();
  });

  it("is open when a field inside has something in it", () => {
    renderSection(true);
    expect(screen.getByText("Inside")).toBeDefined();
  });
});
