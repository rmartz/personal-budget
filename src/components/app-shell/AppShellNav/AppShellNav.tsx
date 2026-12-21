"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { AppShellNavMobile } from "@/components/app-shell/AppShellNav/AppShellNavMobile";
import {
  isActiveLink,
  type NavState,
  primaryLinks,
  toNavState,
} from "@/components/app-shell/AppShellNav/nav-links";
import { ProfileLink } from "@/components/app-shell/AppShellNav/ProfileLink";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import { useAnnuities } from "@/hooks/use-annuities";
import { useAuth } from "@/hooks/use-auth";
import { useCloseEndedMonthsOnLoad } from "@/hooks/use-close-ended-months";
import { useLedgers } from "@/hooks/use-ledgers";
import { cn } from "@/lib/utils";

/** How long the nav waits for the annuities before showing its links anyway. */
const ANNUITIES_WAIT_MS = 2000;

export interface AppShellNavViewProps {
  avatarInitials?: string;
  children: React.ReactNode;
  /** What the links depend on; while it loads the nav shows none of them. */
  nav: NavState;
  pathname: string;
}

export function AppShellNavView({
  avatarInitials,
  children,
  nav,
  pathname,
}: AppShellNavViewProps) {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const linkClass =
    "rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted lg:px-3";
  const ready = nav.kind === "ready";
  const links = ready ? primaryLinks(nav.ledger, nav.hasAnnuities) : [];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="hidden border-b bg-card md:flex">
        <nav
          aria-busy={ready ? undefined : "true"}
          className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4"
        >
          <Link
            href="/dashboard"
            className="text-base font-bold tracking-tight"
          >
            {APP_SHELL_COPY.brand}
          </Link>
          <ul className="flex items-center gap-1">
            {links.map((link) => {
              const active = isActiveLink(pathname, link);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(linkClass, active && "font-semibold")}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <ProfileLink initials={avatarInitials} pathname={pathname} />
        </nav>
      </header>

      <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
        {ready ? (
          <button
            type="button"
            aria-label={APP_SHELL_COPY.menuButtonLabel}
            onClick={() => {
              setOverflowOpen(true);
            }}
            className="grid size-9 place-items-center rounded-md hover:bg-muted"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
        ) : (
          // Keeps the brand centred until the menu has links to open.
          <span aria-hidden="true" className="size-9" />
        )}
        <Link href="/dashboard" className="text-base font-bold tracking-tight">
          {APP_SHELL_COPY.brand}
        </Link>
        <ProfileLink initials={avatarInitials} pathname={pathname} />
      </header>

      <main className="flex-1 pb-20 md:pb-0">{children}</main>

      <AppShellNavMobile
        nav={nav}
        onOverflowOpenChange={setOverflowOpen}
        overflowOpen={overflowOpen}
        pathname={pathname}
      />
    </div>
  );
}

export interface AppShellNavProps {
  children: React.ReactNode;
}

export function deriveInitials(
  displayName: string | null,
  email: string | null,
): string | undefined {
  if (displayName) {
    const parts = displayName.trim().split(/\s+/);
    const first = parts[0]?.charAt(0) ?? "";
    const last = parts[parts.length - 1]?.charAt(0) ?? "";
    return parts.length >= 2
      ? `${first}${last}`.toUpperCase() || undefined
      : first.toUpperCase() || undefined;
  }
  if (email) {
    return email.charAt(0).toUpperCase() || undefined;
  }
  return undefined;
}

export function AppShellNav({ children }: AppShellNavProps) {
  const pathname = usePathname();
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  useCloseEndedMonthsOnLoad(uid);
  // The list reads every transaction for its balances, and the nav needs only
  // the count: it never refetches on its own account. Pages that show the list
  // keep it fresh, and the app's ledger creates and deletes invalidate it. A
  // change made elsewhere (through MCP) shows once such a page refetches.
  const {
    ledgers,
    isLoading: ledgersLoading,
    hasFailed: ledgersFailed,
  } = useLedgers(uid, { refetchOnWindowFocus: false, staleTime: Infinity });
  const { annuities, isLoading: annuitiesLoading } = useAnnuities(uid);
  // The annuities subscription neither answers nor fails while the database
  // is unreachable, so the nav stops waiting for it after a while.
  const [annuitiesWaitOver, setAnnuitiesWaitOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setAnnuitiesWaitOver(true);
    }, ANNUITIES_WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  const avatarInitials = user
    ? deriveInitials(user.displayName, user.email)
    : undefined;
  return (
    <AppShellNavView
      pathname={pathname}
      avatarInitials={avatarInitials}
      nav={toNavState({
        annuitiesLoading,
        annuitiesWaitOver,
        authLoading,
        hasAnnuities: annuities.length > 0,
        ledgers,
        ledgersFailed,
        ledgersLoading,
      })}
    >
      {children}
    </AppShellNavView>
  );
}
