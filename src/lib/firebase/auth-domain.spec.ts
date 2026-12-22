import { describe, expect, it } from "vitest";

import { authDomainForHost } from "@/lib/firebase/auth-domain";

const CONFIGURED = "example-project.firebaseapp.com";

describe("authDomainForHost", () => {
  it("uses the production host itself", () => {
    expect(authDomainForHost("budget.reedmartz.com", CONFIGURED)).toBe(
      "budget.reedmartz.com",
    );
  });

  it("uses the staging host itself", () => {
    expect(authDomainForHost("staging.budget.reedmartz.com", CONFIGURED)).toBe(
      "staging.budget.reedmartz.com",
    );
  });

  it("uses a PR preview host itself", () => {
    expect(
      authDomainForHost("pr-1162.preview.budget.reedmartz.com", CONFIGURED),
    ).toBe("pr-1162.preview.budget.reedmartz.com");
  });

  it("keeps the configured domain on a local host", () => {
    expect(authDomainForHost("sim.localhost:3000", CONFIGURED)).toBe(
      CONFIGURED,
    );
  });

  it("keeps the configured domain on a look-alike host", () => {
    expect(authDomainForHost("evilbudget.reedmartz.com", CONFIGURED)).toBe(
      CONFIGURED,
    );
  });

  it("keeps the configured domain outside a browser", () => {
    expect(authDomainForHost(undefined, CONFIGURED)).toBe(CONFIGURED);
  });
});
