import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LegalLinks } from "@/components/legal/LegalLinks/LegalLinks";
import { LEGAL_LINKS_COPY } from "@/components/legal/LegalLinks/LegalLinks.copy";

afterEach(cleanup);

describe("LegalLinks", () => {
  it.each([
    [LEGAL_LINKS_COPY.privacy, "/privacy"],
    [LEGAL_LINKS_COPY.terms, "/terms"],
  ])("links %s to %s", (name, href) => {
    render(<LegalLinks />);
    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBeNull();
  });
});
