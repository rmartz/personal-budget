import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { DETAIL_BREADCRUMB_COPY } from "@/components/breadcrumb/DetailBreadcrumb/DetailBreadcrumb.copy";

export interface DetailBreadcrumbProps {
  /** This page's own crumb. Leave it out while its name loads, or when the heading is enough. */
  current?: string;
  parentHref: string;
  parentLabel: string;
}

/** A detail page's breadcrumb: an arrow and link up one level, then the page's own name. */
export function DetailBreadcrumb({
  current,
  parentHref,
  parentLabel,
}: DetailBreadcrumbProps) {
  return (
    <nav
      aria-label={DETAIL_BREADCRUMB_COPY.navLabel}
      className="text-sm text-muted-foreground"
    >
      {/* The padding makes a taller tap target without moving the layout. The
          text sets the baseline, not the icon, so it lines up with the next crumb. */}
      <Link
        href={parentHref}
        aria-label={DETAIL_BREADCRUMB_COPY.backLabel(parentLabel)}
        className="-my-1 inline-flex items-baseline gap-1 py-1 hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4 shrink-0 self-center" />
        {parentLabel}
      </Link>
      {current !== undefined && (
        <>
          {" / "}
          <span aria-current="page" className="wrap-anywhere">
            {current}
          </span>
        </>
      )}
    </nav>
  );
}
