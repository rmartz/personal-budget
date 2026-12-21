"use client";

import Link from "next/link";

import {
  isActiveLink,
  type LedgerNavTarget,
  mobileTabs,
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
  hasAnnuities: boolean;
  ledgerTarget: LedgerNavTarget;
  onOverflowOpenChange: (open: boolean) => void;
  overflowOpen: boolean;
  pathname: string;
}

/** The phone-width bottom tab bar and its More overflow menu. */
export function AppShellNavMobile({
  hasAnnuities,
  ledgerTarget,
  onOverflowOpenChange,
  overflowOpen,
  pathname,
}: AppShellNavMobileProps) {
  const moreLinks = overflowLinks(hasAnnuities);
  const moreActive = moreLinks.some((link) => isActiveLink(pathname, link));
  const tabClass = "flex flex-1 items-center justify-center text-xs";

  return (
    <>
      <nav
        aria-label={APP_SHELL_COPY.mobileNavLabel}
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t bg-card md:hidden"
      >
        {mobileTabs(ledgerTarget).map((tab) => {
          const active = isActiveLink(pathname, tab);
          return tab.pending ? (
            <span key={tab.href} aria-hidden="true" className={tabClass} />
          ) : (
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
