import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AdvancedSection } from "@/components/advanced-section/AdvancedSection/AdvancedSection";
import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection/AdvancedSection.copy";

afterEach(cleanup);

function section(hasValue: boolean, hasError = false) {
  return (
    <AdvancedSection hasValue={hasValue} hasError={hasError}>
      <p>Inside</p>
    </AdvancedSection>
  );
}

const summarized = (
  <AdvancedSection hasError={false} summary="Due Feb 1">
    <p>Inside</p>
  </AdvancedSection>
);

function trigger() {
  return screen.getByRole("button", {
    name: ADVANCED_SECTION_COPY.title,
  });
}

describe("AdvancedSection", () => {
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

  it("stays open once the error is fixed", () => {
    const { rerender } = render(section(false, true));
    rerender(section(false));
    expect(screen.getByText("Inside")).toBeDefined();
  });

  it("says its summary with its button while collapsed", () => {
    render(summarized);
    const described = trigger().getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(described)?.textContent).toBe("Due Feb 1");
  });

  it("says a note after its summary", () => {
    render(
      <AdvancedSection
        hasError={false}
        summary="Due Feb 1"
        summaryNote="Wait to save."
      >
        <p>Inside</p>
      </AdvancedSection>,
    );
    const described = trigger().getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(described)?.textContent).toBe(
      "Due Feb 1Wait to save.",
    );
  });

  it("leaves the summary out while open", () => {
    render(summarized);
    fireEvent.click(trigger());
    expect(screen.queryByText("Due Feb 1")).toBeNull();
  });

  it("keeps its fields in the page, hidden, under a summary", () => {
    render(summarized);
    expect(screen.getByText("Inside").closest("[hidden]")).not.toBeNull();
    fireEvent.click(trigger());
    expect(screen.getByText("Inside").closest("[hidden]")).toBeNull();
  });

  it("opens and stays open on an error", () => {
    const { rerender } = render(section(false));
    rerender(section(false, true));
    fireEvent.click(trigger());
    expect(screen.getByText("Inside")).toBeDefined();
  });
});
