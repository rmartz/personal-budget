import { APP_SHELL_COPY } from "@/components/app-shell/copy";

export interface NavLink {
  href: string;
  label: string;
}

/**
 * What the nav's links depend on. Until all of it is known the nav shows no
 * links at all, then shows them together, so none appears after the rest.
 */
export type NavState =
  { kind: "loading" } | { hasAnnuities: boolean; kind: "ready" };

/**
 * The Ledgers item: always the Ledgers list, under one name, however many
 * Ledgers there are (#1216). The list is where a Ledger is added.
 */
export const LEDGERS_LINK: NavLink = {
  href: "/ledgers",
  label: APP_SHELL_COPY.linkLedgers,
};

export interface NavStateInput {
  annuitiesLoading: boolean;
  /** The nav has waited as long as it will for the annuities. */
  annuitiesWaitOver: boolean;
  authLoading: boolean;
  hasAnnuities: boolean;
}

/**
 * The nav waits for the annuities, so Annuities appears with the rest, but
 * not past the wait's end: then the links show, and Annuities joins them if
 * the annuities arrive.
 */
export function toNavState({
  annuitiesLoading,
  annuitiesWaitOver,
  authLoading,
  hasAnnuities,
}: NavStateInput): NavState {
  if (authLoading) return { kind: "loading" };
  if (annuitiesLoading && !annuitiesWaitOver) return { kind: "loading" };
  return { hasAnnuities, kind: "ready" };
}

const ANNUITIES_HREF = "/annuities";

/** Annuities shows only to someone who has one: they can't create one here. */
function withoutEmptyAnnuities(
  links: NavLink[],
  hasAnnuities: boolean,
): NavLink[] {
  return hasAnnuities
    ? links
    : links.filter((link) => link.href !== ANNUITIES_HREF);
}

const DASHBOARD: NavLink = {
  href: "/dashboard",
  label: APP_SHELL_COPY.linkDashboard,
};
const ACCOUNTS: NavLink = {
  href: "/accounts",
  label: APP_SHELL_COPY.linkAccounts,
};
const EXPENSES: NavLink = {
  href: "/expenses",
  label: APP_SHELL_COPY.linkExpenses,
};
const INVESTMENTS: NavLink = {
  href: "/investments",
  label: APP_SHELL_COPY.linkInvestments,
};
const ANNUITIES: NavLink = {
  href: ANNUITIES_HREF,
  label: APP_SHELL_COPY.linkAnnuities,
};
const GOALS: NavLink = { href: "/goals", label: APP_SHELL_COPY.linkGoals };
const RECONCILE: NavLink = {
  href: "/reconcile",
  label: APP_SHELL_COPY.linkReconcile,
};

/**
 * The desktop links: the dashboard, then the order a new user works through
 * the app. Set up accounts and ledgers, record expenses and investments,
 * then plan goals and reconcile.
 */
export function primaryLinks(hasAnnuities: boolean): NavLink[] {
  return withoutEmptyAnnuities(
    [
      DASHBOARD,
      ACCOUNTS,
      LEDGERS_LINK,
      EXPENSES,
      INVESTMENTS,
      ANNUITIES,
      GOALS,
      RECONCILE,
    ],
    hasAnnuities,
  );
}

/** The phone tab bar holds the pages used day to day. */
export function mobileTabs(): NavLink[] {
  return [DASHBOARD, LEDGERS_LINK, GOALS, RECONCILE];
}

/** The phone's More menu holds the rest, in the desktop order. */
export function overflowLinks(hasAnnuities: boolean): NavLink[] {
  return withoutEmptyAnnuities(
    [ACCOUNTS, EXPENSES, INVESTMENTS, ANNUITIES],
    hasAnnuities,
  );
}

export function isActiveRoute(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isActiveLink(pathname: string, link: NavLink): boolean {
  return isActiveRoute(pathname, link.href);
}
