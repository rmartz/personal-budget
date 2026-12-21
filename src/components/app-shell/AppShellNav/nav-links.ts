import { APP_SHELL_COPY } from "@/components/app-shell/copy";

export interface NavLink {
  href: string;
  label: string;
  /** The path whose pages mark this link active, when it isn't `href`. */
  matchHref?: string;
  /** Holds the link's place without a label while its target is unknown. */
  pending?: boolean;
}

/**
 * Where the ledgers nav item leads. Someone with exactly one ledger goes
 * straight to it, as "Transactions"; anyone else gets the Ledgers list.
 */
export type LedgerNavTarget =
  { kind: "list" } | { kind: "loading" } | { kind: "single"; ledgerId: string };

const LEDGERS_HREF = "/ledgers";

function ledgerNavLink(target: LedgerNavTarget): NavLink {
  switch (target.kind) {
    case "list":
      return { href: LEDGERS_HREF, label: APP_SHELL_COPY.linkLedgers };
    case "loading":
      return {
        href: LEDGERS_HREF,
        label: APP_SHELL_COPY.linkTransactions,
        pending: true,
      };
    case "single":
      return {
        href: `${LEDGERS_HREF}/${encodeURIComponent(target.ledgerId)}`,
        label: APP_SHELL_COPY.linkTransactions,
        matchHref: LEDGERS_HREF,
      };
  }
}

interface LedgerNavInput {
  authLoading: boolean;
  ledgers: { id: string }[];
  /** A load attempt failed; retries may still be under way. */
  ledgersFailed: boolean;
  ledgersLoading: boolean;
}

/**
 * Until the ledgers are known the item waits, rather than show one label and
 * then switch to the other. A failed attempt falls back to the list at once,
 * rather than leave the item blank through the retries; if a retry then
 * finds a single ledger, the item switches to it.
 */
export function toLedgerNavTarget({
  authLoading,
  ledgers,
  ledgersFailed,
  ledgersLoading,
}: LedgerNavInput): LedgerNavTarget {
  if (authLoading) return { kind: "loading" };
  if (ledgersLoading && !ledgersFailed) return { kind: "loading" };
  const [only] = ledgers;
  return ledgers.length === 1 && only !== undefined
    ? { kind: "single", ledgerId: only.id }
    : { kind: "list" };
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

export function primaryLinks(
  ledgerTarget: LedgerNavTarget,
  hasAnnuities: boolean,
): NavLink[] {
  return withoutEmptyAnnuities(
    [
      { href: "/reconcile", label: APP_SHELL_COPY.linkReconcile },
      ledgerNavLink(ledgerTarget),
      { href: "/goals", label: APP_SHELL_COPY.linkGoals },
      { href: "/investments", label: APP_SHELL_COPY.linkInvestments },
      { href: ANNUITIES_HREF, label: APP_SHELL_COPY.linkAnnuities },
      { href: "/accounts", label: APP_SHELL_COPY.linkAccounts },
      { href: "/expenses", label: APP_SHELL_COPY.linkExpenses },
    ],
    hasAnnuities,
  );
}

export function mobileTabs(ledgerTarget: LedgerNavTarget): NavLink[] {
  return [
    { href: "/reconcile", label: APP_SHELL_COPY.linkReconcile },
    ledgerNavLink(ledgerTarget),
    { href: "/goals", label: APP_SHELL_COPY.linkGoals },
    { href: "/investments", label: APP_SHELL_COPY.linkInvest },
  ];
}

export function overflowLinks(hasAnnuities: boolean): NavLink[] {
  return withoutEmptyAnnuities(
    [
      { href: ANNUITIES_HREF, label: APP_SHELL_COPY.linkAnnuities },
      { href: "/accounts", label: APP_SHELL_COPY.linkAccounts },
      { href: "/expenses", label: APP_SHELL_COPY.linkExpenses },
    ],
    hasAnnuities,
  );
}

export function isActiveRoute(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isActiveLink(pathname: string, link: NavLink): boolean {
  return isActiveRoute(pathname, link.matchHref ?? link.href);
}
