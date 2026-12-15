"use client";

import { Info } from "lucide-react";
import { type ReactNode, useState } from "react";

import { cn } from "@/lib/utils";

import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

export interface InfoTooltipProps {
  /** The text that carries the hover information. */
  children: ReactNode;
  className?: string;
  /** The information shown on hover, focus or tap, and read by screen readers. */
  label: string;
}

/**
 * Text with more information on hover. Use it for every piece of hover-only
 * information instead of a `title` attribute: it opens at once on hover or
 * keyboard focus, opens on tap where there is no hover, and its dotted
 * underline and info icon show that more information is available. Screen
 * readers read the label as part of the text.
 */
export function InfoTooltip({ children, className, label }: InfoTooltipProps) {
  // Controlled so a tap (touch has no hover) opens it too; pressing outside
  // or Escape closes it.
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        delay={0}
        closeOnClick={false}
        onClick={() => {
          setOpen(true);
        }}
        className={cn(
          "inline-flex cursor-help items-center gap-0.5 rounded-sm underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring",
          className,
        )}
      >
        {children}
        <Info aria-hidden="true" className="size-3 shrink-0" />
        <span className="sr-only"> {label}</span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
