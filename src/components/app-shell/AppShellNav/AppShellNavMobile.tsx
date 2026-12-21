"use client";

import Link from "next/link";

import {
  isActiveLink,
  mobileTabs,
  type NavState,
  overflowLinks,
} from "@/components/app-shell/AppShellNav/nav-links";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import {
  Dialog,
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface AppShellNavMobileProps {
  nav: NavState;
  onOverflowOpenChange: (open: boolean) => void;
  overflowOpen: boolean;
  pathname: string;
}

/**
 * The phone-width bottom tab bar and its More overflow menu. While the nav
 * loads, the bar keeps its place with no tabs in it.
 */
export function AppShellNavMobile({
  nav,
  onOverflowOpenChange,
  overflowOpen,
  pathname,
}: AppShellNavMobileProps) {
  const ready = nav.kind === "ready";
  const tabs = ready ? mobileTabs(nav.ledger) : [];
  const moreLinks = ready ? overflowLinks(nav.hasAnnuities) : [];
  const moreActive = moreLinks.some((link) => isActiveLink(pathname, link));
  const tabClass = "flex flex-1 items-center justify-center text-xs";

  return (
    <>
      <nav
        aria-label={APP_SHELL_COPY.mobileNavLabel}
        aria-busy={ready ? undefined : "true"}
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t bg-card md:hidden"
      >
        {tabs.map((tab) => {
          const active = isActiveLink(pathname, tab);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                tabClass,
                active ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
        {ready && (
          <button
            type="button"
            aria-current={moreActive ? "page" : undefined}
            onClick={() => {
              onOverflowOpenChange(true);
            }}
            className={cn(
              tabClass,
              moreActive ? "font-semibold" : "text-muted-foreground",
            )}
          >
            {APP_SHELL_COPY.moreLabel}
          </button>
        )}
      </nav>

      <Dialog open={overflowOpen} onOpenChange={onOverflowOpenChange}>
        <DialogPortal>
          <DialogBackdrop className="z-50" />
          <DialogPopup className="max-w-sm">
            <DialogTitle>{APP_SHELL_COPY.moreOverflowTitle}</DialogTitle>
            <ul className="mt-4 flex flex-col gap-1">
              {moreLinks.map((link) => {
                const active = isActiveLink(pathname, link);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => {
                        onOverflowOpenChange(false);
                      }}
                      className={cn(
                        "block rounded-md px-3 py-2 text-sm hover:bg-muted",
                        active && "font-semibold",
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </DialogPopup>
        </DialogPortal>
      </Dialog>
    </>
  );
}
