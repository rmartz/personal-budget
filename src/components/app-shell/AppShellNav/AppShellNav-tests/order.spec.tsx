import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShellNavView } from "@/components/app-shell/AppShellNav/AppShellNav";
import { makeNavState } from "@/components/app-shell/AppShellNav/AppShellNav-tests/make-nav-state";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";

afterEach(cleanup);

function renderNav(hasAnnuities: boolean, pathname = "/goals") {
  render(
    <AppShellNavView nav={makeNavState({ hasAnnuities })} pathname={pathname}>
      content
    </AppShellNavView>,
  );
}

function desktopLabels() {
  // The desktop header comes first; the phone header holds no links list.
  const [desktopHeader] = screen.getAllByRole("banner");
  if (desktopHeader === undefined) throw new Error("No desktop header");
  return within(desktopHeader)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

function mobileTabLabels() {
  return within(
    screen.getByRole("navigation", { name: APP_SHELL_COPY.mobileNavLabel }),
  )
    .getAllByRole("link")
    .map((link) => link.textContent);
}

function moreLabels() {
  fireEvent.click(
    screen.getByRole("button", { name: APP_SHELL_COPY.moreLabel }),
  );
  return within(screen.getByRole("dialog"))
    .getAllByRole("link")
    .map((link) => link.textContent);
}

describe("AppShellNavView — link order", () => {
  it("orders the desktop links, with Annuities after Investments for someone with one", () => {
    renderNav(true);
    expect(desktopLabels()).toEqual([
      APP_SHELL_COPY.linkDashboard,
      APP_SHELL_COPY.linkAccounts,
      APP_SHELL_COPY.linkLedgers,
      APP_SHELL_COPY.linkExpenses,
      APP_SHELL_COPY.linkInvestments,
      APP_SHELL_COPY.linkAnnuities,
      APP_SHELL_COPY.linkGoals,
      APP_SHELL_COPY.linkReconcile,
    ]);
  });

  it("puts the day-to-day pages in the phone tab bar", () => {
    renderNav(false);
    expect(mobileTabLabels()).toEqual([
      APP_SHELL_COPY.linkDashboard,
      APP_SHELL_COPY.linkLedgers,
      APP_SHELL_COPY.linkGoals,
      APP_SHELL_COPY.linkReconcile,
    ]);
  });

  it("marks More current on Investments, which it now holds", () => {
    renderNav(false, "/investments");
    expect(
      screen
        .getByRole("button", { name: APP_SHELL_COPY.moreLabel })
        .getAttribute("aria-current"),
    ).toBe("page");
  });

  it("puts the rest in More, in the desktop order", () => {
    renderNav(true);
    expect(moreLabels()).toEqual([
      APP_SHELL_COPY.linkAccounts,
      APP_SHELL_COPY.linkExpenses,
      APP_SHELL_COPY.linkInvestments,
      APP_SHELL_COPY.linkAnnuities,
    ]);
  });
});

describe("AppShellNavView — the Dashboard tab", () => {
  it("opens the dashboard, on desktop and in the tab bar", () => {
    renderNav(false);
    expect(
      screen
        .getAllByRole("link", { name: APP_SHELL_COPY.linkDashboard })
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/dashboard", "/dashboard"]);
  });

  it("is the current page on the dashboard", () => {
    renderNav(false, "/dashboard");
    expect(
      screen
        .getAllByRole("link", { name: APP_SHELL_COPY.linkDashboard })
        .map((link) => link.getAttribute("aria-current")),
    ).toEqual(["page", "page"]);
  });

  it("isn't the current page elsewhere", () => {
    renderNav(false, "/goals");
    expect(
      screen
        .getAllByRole("link", { name: APP_SHELL_COPY.linkDashboard })
        .map((link) => link.getAttribute("aria-current")),
    ).toEqual([null, null]);
  });
});
