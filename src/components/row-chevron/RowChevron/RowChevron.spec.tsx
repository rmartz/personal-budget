import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RowChevron } from "@/components/row-chevron/RowChevron";

afterEach(cleanup);

describe("RowChevron", () => {
  it("is hidden from screen readers, since the row's link names it", () => {
    const { container } = render(<RowChevron />);
    expect(
      container
        .querySelector("[data-row-chevron]")
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("keeps the classes it is given", () => {
    const { container } = render(<RowChevron className="ml-1" />);
    expect(
      container.querySelector("[data-row-chevron]")?.getAttribute("class"),
    ).toContain("ml-1");
  });
});
