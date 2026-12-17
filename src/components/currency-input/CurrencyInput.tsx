"use client";

import { CURRENCY_INPUT_COPY } from "@/components/currency-input/CurrencyInput.copy";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface CurrencyInputProps extends Omit<InputProps, "type"> {
  /** An amount without its own `$`, as `currencyAmountFormatter` writes it. */
  placeholder?: string;
}

/**
 * A numeric dollar-amount input with a fixed `$` at its left edge, so a typed
 * amount reads as money just like a formatted one. The input stays
 * `type="number"`; the `$` is decoration only, never part of the value.
 */
export function CurrencyInput({ className, ...props }: CurrencyInputProps) {
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground"
      >
        {CURRENCY_INPUT_COPY.prefix}
      </span>
      <Input type="number" className={cn("pl-6", className)} {...props} />
    </div>
  );
}
