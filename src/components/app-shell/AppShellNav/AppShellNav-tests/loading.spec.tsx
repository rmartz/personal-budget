import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";

afterEach(cleanup);

function renderLoadingNav() {
  render(
    <AppShellNavView pathname="/reconcile" nav={{ kind: "loading" }}>
      page content
    </AppShellNavView>,
  );
}

describe("AppShellNavView — while the nav loads", () => {
  it("shows no nav links, on desktop or mobile", () => {
    renderLoadingNav();
    const footer = screen.getByRole("contentinfo");
    const hrefs = screen
      .getAllByRole("link")
      .filter((link) => !footer.contains(link))
      .map((link) => link.getAttribute("href"));
    expect(
      hrefs.filter((href) => href !== "/dashboard" && href !== "/profile"),
    ).toEqual([]);
  });

  it("holds the More button too", () => {
    renderLoadingNav();
    expect(
      screen.queryByRole("button", { name: APP_SHELL_COPY.moreLabel }),
    ).toBeNull();
  });

  it("holds the phone menu button, which would open an empty menu", () => {
    renderLoadingNav();
    expect(
      screen.queryByRole("button", { name: APP_SHELL_COPY.menuButtonLabel }),
    ).toBeNull();
  });

  it("marks both navigation regions busy", () => {
    renderLoadingNav();
    expect(
      screen
        .getAllByRole("navigation")
        .map((nav) => nav.getAttribute("aria-busy")),
    ).toEqual(["true", "true"]);
  });

  it("keeps the brand", () => {
    renderLoadingNav();
    expect(
      screen.getAllByRole("link", { name: APP_SHELL_COPY.brand }),
    ).toHaveLength(2);
  });

  it("keeps the profile link", () => {
    renderLoadingNav();
    expect(
      screen.getAllByRole("link", { name: APP_SHELL_COPY.linkProfile }),
    ).toHaveLength(2);
  });

  it("still shows the page", () => {
    renderLoadingNav();
    expect(screen.getByText("page content")).toBeDefined();
  });
});
