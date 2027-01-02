import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AuthLayout from "@/app/(auth)/layout";
import { LEGAL_LINKS_COPY } from "@/components/legal/LegalLinks";

afterEach(cleanup);

describe("AuthLayout", () => {
  it.each([
    [LEGAL_LINKS_COPY.privacy, "/privacy"],
    [LEGAL_LINKS_COPY.terms, "/terms"],
  ])("links %s to %s in a new tab, keeping what was typed", (name, href) => {
    render(<AuthLayout>Page</AuthLayout>);
    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBe("_blank");
  });
});
