import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SectionHeader } from "@/components/section-header/SectionHeader/SectionHeader";

afterEach(cleanup);

describe("SectionHeader", () => {
  it("puts the actions in the heading's row", () => {
    render(
      <SectionHeader actions={<button type="button">Add holding</button>}>
        <h2>Investments</h2>
      </SectionHeader>,
    );
    expect(screen.getByRole("button").closest("div")?.parentElement).toBe(
      screen.getByRole("heading").parentElement,
    );
  });

  it("renders only the heading when there are no actions", () => {
    const { container } = render(
      <SectionHeader>
        <h2>Investments</h2>
      </SectionHeader>,
    );
    expect(container.firstElementChild?.childElementCount).toBe(1);
  });
});
