/**
 * Where an amount's text sits in a `CurrencyInput`: inset by the input's
 * border and padding, at the form-field size. `CurrencyInput` applies it, and
 * an amount shown as plain text in the same column (`AMOUNT_TEXT_CLASS`)
 * applies it too, so the plain text lines up with the typed text rather than
 * with the box. Change it here and both move together.
 */
export const AMOUNT_TEXT_INSET = "border px-2.5 text-base pointer-fine:text-sm";

/**
 * An amount shown as plain text in a column of `CurrencyInput`s: the input's
 * inset with an invisible border, right-aligned like the inputs' amounts.
 */
export const AMOUNT_TEXT_CLASS = `${AMOUNT_TEXT_INSET} border-transparent text-right tabular-nums`;
