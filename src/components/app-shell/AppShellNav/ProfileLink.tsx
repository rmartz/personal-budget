"use client";

import Link from "next/link";

import { isActiveRoute } from "@/components/app-shell/AppShellNav/nav-links";
import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import { cn } from "@/lib/utils";

interface ProfileLinkProps {
  initials?: string;
  pathname: string;
}

export function ProfileLink({ initials, pathname }: ProfileLinkProps) {
  const active = isActiveRoute(pathname, "/profile");
  return (
    <Link
      href="/profile"
      aria-current={active ? "page" : undefined}
      aria-label={APP_SHELL_COPY.linkProfile}
      className={cn(
        "grid size-8 place-items-center rounded-full bg-muted text-xs font-medium transition-colors hover:bg-foreground/15",
        active && "font-semibold ring-2 ring-foreground",
      )}
    >
      {initials ?? APP_SHELL_COPY.avatarFallback}
    </Link>
  );
}
