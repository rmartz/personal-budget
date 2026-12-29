"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { AppShellNavMobile } from "@/components/app-shell/AppShellNav/AppShellNavMobile";
import {
  isActiveLink,
  type NavState,
  primaryLinks,
} from "@/components/app-shell/AppShellNav/nav-links";
import { ProfileLink } from "@/components/app-shell/AppShellNav/ProfileLink";
import { useNavState } from "@/components/app-shell/AppShellNav/use-nav-state";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import { LegalLinks } from "@/components/legal";
import { useAnnuities } from "@/hooks/use-annuities";
import { useAuth } from "@/hooks/use-auth";
import { useCloseEndedMonthsOnLoad } from "@/hooks/use-close-ended-months";
import { cn } from "@/lib/utils";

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
    "rounded-md px-3 py-2 text-sm transition-colors hover:bg-muted";
  const ready = nav.kind === "ready";
  const links = ready ? primaryLinks(nav.hasAnnuities) : [];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="hidden border-b bg-card lg:flex">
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

      <header className="flex h-14 items-center justify-between border-b bg-card px-4 lg:hidden">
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

      <main className="flex-1">{children}</main>

      {/* The padding clears the fixed tab bar. */}
      <div className="pb-16 lg:pb-0">
        <LegalLinks />
      </div>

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
  const { annuities, isLoading: annuitiesLoading } = useAnnuities(uid);
  const nav = useNavState(uid, {
    annuitiesLoading,
    authLoading,
    hasAnnuities: annuities.length > 0,
  });
  const avatarInitials = user
    ? deriveInitials(user.displayName, user.email)
    : undefined;
  return (
    <AppShellNavView
      pathname={pathname}
      avatarInitials={avatarInitials}
      nav={nav}
    >
      {children}
    </AppShellNavView>
  );
}
