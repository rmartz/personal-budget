import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LinkedText } from "@/components/linked-text/LinkedText/LinkedText";

afterEach(cleanup);

const SEGMENTS = [
  { text: "Read the " },
  { href: "/rules", text: "rules" },
  { text: " first." },
];

describe("LinkedText", () => {
  it("renders plain text without a link", () => {
    render(<LinkedText text="No links here." />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("joins the segments into one sentence", () => {
    const { container } = render(<LinkedText text={SEGMENTS} />);
    expect(container.textContent).toBe("Read the rules first.");
  });

  it("links the segment that has an href", () => {
    render(<LinkedText text={SEGMENTS} />);
    expect(
      screen.getByRole("link", { name: "rules" }).getAttribute("href"),
    ).toBe("/rules");
  });

  it("opens links in the same tab by default", () => {
    render(<LinkedText text={SEGMENTS} />);
    expect(
      screen.getByRole("link", { name: "rules" }).getAttribute("target"),
    ).toBeNull();
  });

  it("opens links in a new tab when asked", () => {
    render(<LinkedText openInNewTab text={SEGMENTS} />);
    expect(
      screen.getByRole("link", { name: "rules" }).getAttribute("target"),
    ).toBe("_blank");
  });
});
