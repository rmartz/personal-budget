import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  /** The section's heading element. */
  children: ReactNode;
  /** The section's create buttons, right-aligned beside the heading. */
  actions?: ReactNode;
  className?: string;
}

/**
 * A section's heading row. A create button sits here, in line with the
 * heading of the section that manages what it creates (#1079), never at the
 * section's foot. The buttons wrap under the heading on a narrow screen.
 */
export function SectionHeader({
  actions,
  children,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2",
        className,
      )}
    >
      {children}
      {actions !== undefined && (
        <div className="flex flex-wrap gap-2">{actions}</div>
      )}
    </div>
  );
}
