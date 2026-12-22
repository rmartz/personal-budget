import { APP_SHELL_COPY } from "@/components/app-shell/copy";

export interface NavLink {
  href: string;
  label: string;
  /** The path whose pages mark this link active, when it isn't `href`. */
  matchHref?: string;
}

/**
 * Where the ledgers nav item leads. Someone with exactly one ledger goes
 * straight to it, as "Transactions"; anyone else gets the Ledgers list.
 */
export type LedgerNavTarget =
  { kind: "list" } | { kind: "single"; ledgerId: string };

/**
 * What the nav's links depend on. Until all of it is known the nav shows no
 * links at all, then shows them together, so no item is ever blank and none
 * appears or changes after the rest.
 */
export type NavState =
  | { kind: "loading" }
  | { hasAnnuities: boolean; kind: "ready"; ledger: LedgerNavTarget };

const LEDGERS_HREF = "/ledgers";

/** Where the ledgers item leads, and its label, for `target`. */
export function ledgerNavLink(target: LedgerNavTarget): NavLink {
  return target.kind === "single"
    ? {
        href: `${LEDGERS_HREF}/${encodeURIComponent(target.ledgerId)}`,
        label: APP_SHELL_COPY.linkTransactions,
        matchHref: LEDGERS_HREF,
      }
    : { href: LEDGERS_HREF, label: APP_SHELL_COPY.linkLedgers };
}

/**
 * The rule every "ledgers or transactions" entry point follows (#1022,
 * #1102): exactly one ledger is its Transactions, anything else the list.
 */
export function ledgerNavTargetOf(ledgers: { id: string }[]): LedgerNavTarget {
  const [only] = ledgers;
  return ledgers.length === 1 && only !== undefined
    ? { kind: "single", ledgerId: only.id }
    : { kind: "list" };
}

export interface NavStateInput {
  annuitiesLoading: boolean;
  /** The nav has waited as long as it will for the annuities. */
  annuitiesWaitOver: boolean;
  authLoading: boolean;
  hasAnnuities: boolean;
  ledgers: { id: string }[];
  /** A load attempt failed; retries may still be under way. */
  ledgersFailed: boolean;
  ledgersLoading: boolean;
}

/**
 * The nav waits for the ledgers rather than show one label and then switch
 * to the other. A failed attempt falls back to the list at once, rather than
 * hold the nav through the retries; if a retry then finds a single ledger,
 * the item switches to it. It also waits for the annuities, so Annuities
 * appears with the rest, but not past a ledgers failure or the wait's end:
 * then the links show, and Annuities joins them if the annuities arrive.
 */
export function toNavState({
  annuitiesLoading,
  annuitiesWaitOver,
  authLoading,
  hasAnnuities,
  ledgers,
  ledgersFailed,
  ledgersLoading,
}: NavStateInput): NavState {
  if (authLoading) return { kind: "loading" };
  if (ledgersLoading && !ledgersFailed) return { kind: "loading" };
  if (annuitiesLoading && !annuitiesWaitOver && !ledgersFailed) {
    return { kind: "loading" };
  }
  return { hasAnnuities, kind: "ready", ledger: ledgerNavTargetOf(ledgers) };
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
 * the app. Set up accounts, record transactions, expenses and investments,
 * then plan goals and reconcile.
 */
export function primaryLinks(
  ledgerTarget: LedgerNavTarget,
  hasAnnuities: boolean,
): NavLink[] {
  return withoutEmptyAnnuities(
    [
      DASHBOARD,
      ACCOUNTS,
      ledgerNavLink(ledgerTarget),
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
export function mobileTabs(ledgerTarget: LedgerNavTarget): NavLink[] {
  return [DASHBOARD, ledgerNavLink(ledgerTarget), GOALS, RECONCILE];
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
  return isActiveRoute(pathname, link.matchHref ?? link.href);
}
