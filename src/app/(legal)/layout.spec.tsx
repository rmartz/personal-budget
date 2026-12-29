import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import LegalLayout from "@/app/(legal)/layout";
import { LEGAL_LINKS_COPY } from "@/components/legal/LegalLinks";

afterEach(cleanup);

describe("LegalLayout", () => {
  it.each([
    [LEGAL_LINKS_COPY.privacy, "/privacy"],
    [LEGAL_LINKS_COPY.terms, "/terms"],
  ])("links %s to %s", (name, href) => {
    render(<LegalLayout>Page</LegalLayout>);
    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBeNull();
  });
});
