import type { NavState } from "@/components/app-shell/AppShellNav/nav-links";

type ReadyNavState = Extract<NavState, { kind: "ready" }>;

/** A loaded nav: the Ledgers list and no Annuities unless overridden. */
export function makeNavState(
  overrides: Partial<Omit<ReadyNavState, "kind">> = {},
): NavState {
  return {
    hasAnnuities: false,
    ledger: { kind: "list" },
    ...overrides,
    kind: "ready",
  };
}
