import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LEGAL_OPERATOR_COPY } from "@/components/legal/copy";
import { PrivacyPolicy } from "@/components/legal/PrivacyPolicy/PrivacyPolicy";
import { PRIVACY_POLICY_COPY } from "@/components/legal/PrivacyPolicy/PrivacyPolicy.copy";

afterEach(cleanup);

describe("PrivacyPolicy", () => {
  it("renders its title", () => {
    render(<PrivacyPolicy />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      PRIVACY_POLICY_COPY.title,
    );
  });

  it("renders every section", () => {
    render(<PrivacyPolicy />);
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(PRIVACY_POLICY_COPY.sections.map(({ heading }) => heading));
  });

  it("links the contact address as an email", () => {
    render(<PrivacyPolicy />);
    const { href, text } = LEGAL_OPERATOR_COPY.contact;
    expect(screen.getByRole("link", { name: text }).getAttribute("href")).toBe(
      href,
    );
  });
});
