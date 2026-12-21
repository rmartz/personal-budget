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

describe("AppShellNavView — profile icon", () => {
  function getProfileLinks() {
    return screen.getAllByRole("link", { name: APP_SHELL_COPY.linkProfile });
  }

  it("opens the profile page from the desktop and mobile headers only", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    expect(getProfileLinks().map((link) => link.getAttribute("href"))).toEqual([
      "/profile",
      "/profile",
    ]);
  });

  it("isn't repeated in the More menu", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: APP_SHELL_COPY.moreLabel }),
    );
    expect(
      within(screen.getByRole("dialog")).queryByRole("link", {
        name: APP_SHELL_COPY.linkProfile,
      }),
    ).toBeNull();
  });

  it("is marked as the current page on /profile", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/profile">
        content
      </AppShellNavView>,
    );
    expect(
      getProfileLinks().map((link) => link.getAttribute("aria-current")),
    ).toEqual(["page", "page"]);
  });

  it("isn't marked as the current page elsewhere", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/ledgers">
        content
      </AppShellNavView>,
    );
    expect(
      getProfileLinks().map((link) => link.getAttribute("aria-current")),
    ).toEqual([null, null]);
  });

  it("shows the user's initials", () => {
    render(
      <AppShellNavView
        nav={makeNavState()}
        pathname="/reconcile"
        avatarInitials="JD"
      >
        content
      </AppShellNavView>,
    );
    expect(getProfileLinks().map((link) => link.textContent)).toEqual([
      "JD",
      "JD",
    ]);
  });

  it("shows a placeholder when there are no initials", () => {
    render(
      <AppShellNavView nav={makeNavState()} pathname="/reconcile">
        content
      </AppShellNavView>,
    );
    expect(getProfileLinks().map((link) => link.textContent)).toEqual([
      APP_SHELL_COPY.avatarFallback,
      APP_SHELL_COPY.avatarFallback,
    ]);
  });
});
