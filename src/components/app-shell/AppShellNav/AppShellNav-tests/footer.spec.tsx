import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";

afterEach(cleanup);

describe("AppShellNavView — footer", () => {
  it("links to the privacy policy and terms", () => {
    render(
      <AppShellNavView pathname="/reconcile" nav={{ kind: "loading" }}>
        page content
      </AppShellNavView>,
    );
    expect(
      within(screen.getByRole("contentinfo"))
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/privacy", "/terms"]);
  });
});
