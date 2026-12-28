import { describe, expect, it } from "vitest";

import {
  LEDGERS_LINK,
  mobileTabs,
  primaryLinks,
  toNavState,
} from "@/components/app-shell/AppShellNav/nav-links";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";

/** Everything loaded, no annuities: each test changes one thing. */
const LOADED = {
  annuitiesLoading: false,
  annuitiesWaitOver: false,
  authLoading: false,
  hasAnnuities: false,
};

describe("toNavState", () => {
  it("waits while the user is still being signed in", () => {
    expect(toNavState({ ...LOADED, authLoading: true })).toEqual({
      kind: "loading",
    });
  });

  it("waits while the annuities load", () => {
    expect(toNavState({ ...LOADED, annuitiesLoading: true })).toEqual({
      kind: "loading",
    });
  });

  it("stops waiting for the annuities once the wait is over", () => {
    expect(
      toNavState({
        ...LOADED,
        annuitiesLoading: true,
        annuitiesWaitOver: true,
      }),
    ).toMatchObject({ hasAnnuities: false, kind: "ready" });
  });

  it("shows the links once everything has loaded", () => {
    expect(toNavState(LOADED)).toEqual({ hasAnnuities: false, kind: "ready" });
  });

  it("carries whether the user has an annuity", () => {
    expect(toNavState({ ...LOADED, hasAnnuities: true })).toMatchObject({
      hasAnnuities: true,
    });
  });
});

describe("LEDGERS_LINK", () => {
  it("is the Ledgers list under one name (#1216)", () => {
    expect(LEDGERS_LINK).toEqual({
      href: "/ledgers",
      label: APP_SHELL_COPY.linkLedgers,
    });
  });

  it("is in the desktop links", () => {
    expect(primaryLinks(false)).toContain(LEDGERS_LINK);
  });

  it("is a phone tab", () => {
    expect(mobileTabs()).toContain(LEDGERS_LINK);
  });
});
