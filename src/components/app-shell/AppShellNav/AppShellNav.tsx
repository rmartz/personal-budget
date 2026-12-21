"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { AppShellNavMobile } from "@/components/app-shell/AppShellNav/AppShellNavMobile";
import {
  isActiveLink,
  type LedgerNavTarget,
  primaryLinks,
  toLedgerNavTarget,
} from "@/components/app-shell/AppShellNav/nav-links";
import { ProfileLink } from "@/components/app-shell/AppShellNav/ProfileLink";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import { useAnnuities } from "@/hooks/use-annuities";
import { useAuth } from "@/hooks/use-auth";
import { useCloseEndedMonthsOnLoad } from "@/hooks/use-close-ended-months";
import { useLedgers } from "@/hooks/use-ledgers";
import { cn } from "@/lib/utils";

export interface AppShellNavViewProps {
  avatarInitials?: string;
  children: React.ReactNode;
  /** Whether the user has an annuity; the Annuities link shows only then. */
  hasAnnuities?: boolean;
  /** Where the ledgers item leads; the Ledgers list unless given. */
  ledgerTarget?: LedgerNavTarget;
  pathname: string;
}

export function AppShellNavView({
  avatarInitials,
  children,
  hasAnnuities = false,
  ledgerTarget = { kind: "list" },
  pathname,
}: AppShellNavViewProps) {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const linkClass =
    "rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted lg:px-3";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="hidden border-b bg-card md:flex">
        <nav className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
          <Link
            href="/dashboard"
            className="text-base font-bold tracking-tight"
          >
            {APP_SHELL_COPY.brand}
          </Link>
          <ul className="flex items-center gap-1">
            {primaryLinks(ledgerTarget, hasAnnuities).map((link) => {
              const active = isActiveLink(pathname, link);
              return (
                <li
                  key={link.href}
                  aria-hidden={link.pending ? "true" : undefined}
                >
                  {link.pending ? (
                    // Holds the item's place while its label isn't known yet.
                    <span className={cn(linkClass, "invisible")}>
                      {link.label}
                    </span>
                  ) : (
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(linkClass, active && "font-semibold")}
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          <ProfileLink initials={avatarInitials} pathname={pathname} />
        </nav>
      </header>

      <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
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
        <Link href="/dashboard" className="text-base font-bold tracking-tight">
          {APP_SHELL_COPY.brand}
        </Link>
        <ProfileLink initials={avatarInitials} pathname={pathname} />
      </header>

      <main className="flex-1 pb-20 md:pb-0">{children}</main>

      <AppShellNavMobile
        hasAnnuities={hasAnnuities}
        ledgerTarget={ledgerTarget}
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
  const { annuities } = useAnnuities(uid);
  const avatarInitials = user
    ? deriveInitials(user.displayName, user.email)
    : undefined;
  return (
    <AppShellNavView
      pathname={pathname}
      avatarInitials={avatarInitials}
      hasAnnuities={annuities.length > 0}
      ledgerTarget={toLedgerNavTarget({
        authLoading,
        ledgers,
        ledgersFailed,
        ledgersLoading,
      })}
    >
      {children}
    </AppShellNavView>
  );
}
