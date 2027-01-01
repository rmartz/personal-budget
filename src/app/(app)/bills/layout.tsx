import type { Metadata } from "next";
import type { ReactNode } from "react";

import { BILLS_VIEW_COPY } from "@/components/bills/BillsView/BillsView.copy";

/**
 * The browser title of the Bills page and of each Bill's own page. This can't
 * go in the pages, which are client components.
 */
export const metadata: Metadata = {
  title: BILLS_VIEW_COPY.pageTitle,
};

interface BillsLayoutProps {
  children: ReactNode;
}

export default function BillsLayout({ children }: BillsLayoutProps) {
  return children;
}
