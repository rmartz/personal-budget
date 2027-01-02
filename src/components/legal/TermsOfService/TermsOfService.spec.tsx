import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEGAL_OPERATOR_COPY } from "@/components/legal/copy";
import { TermsOfService } from "@/components/legal/TermsOfService/TermsOfService";
import { TERMS_OF_SERVICE_COPY } from "@/components/legal/TermsOfService/TermsOfService.copy";

afterEach(cleanup);

describe("TermsOfService", () => {
  it("renders its title", () => {
    render(<TermsOfService />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      TERMS_OF_SERVICE_COPY.title,
    );
  });

  it("renders every section", () => {
    render(<TermsOfService />);
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(TERMS_OF_SERVICE_COPY.sections.map(({ heading }) => heading));
  });

  it("links the contact address as an email", () => {
    render(<TermsOfService />);
    const { href, text } = LEGAL_OPERATOR_COPY.contact;
    expect(screen.getByRole("link", { name: text }).getAttribute("href")).toBe(
      href,
    );
  });
});
