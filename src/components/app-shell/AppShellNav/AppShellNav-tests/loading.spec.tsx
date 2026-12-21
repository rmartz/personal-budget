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
    const hrefs = screen
      .getAllByRole("link")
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

  it("keeps the brand in place", () => {
    renderLoadingNav();
    expect(
      screen.getAllByRole("link", { name: APP_SHELL_COPY.brand }),
    ).toHaveLength(2);
  });

  it("keeps the profile link in place", () => {
    renderLoadingNav();
    expect(
      screen.getAllByRole("link", { name: APP_SHELL_COPY.linkProfile }),
    ).toHaveLength(2);
  });

  it("keeps the phone tab bar's place", () => {
    renderLoadingNav();
    expect(
      screen.getByRole("navigation", { name: APP_SHELL_COPY.mobileNavLabel })
        .className,
    ).toContain("h-16");
  });

  it("still shows the page", () => {
    renderLoadingNav();
    expect(screen.getByText("page content")).toBeDefined();
  });
});
