/**
 * Row actions that show only on hover, shared by the goals (#826) and
 * transaction (#850) tables. Every class applies only where the pointer can
 * hover; touch screens, which can't, keep each table's own pinned column.
 *
 * Put `group` on the row and tint it `hover:bg-muted/30`, which the panel
 * matches.
 */

/**
 * The actions column's cells, the heading included: no width, padding,
 * background, shadow or edge strip, since the panel floats over the row's end
 * instead. The cell must be positioned (the pinned column's `sticky` is). The
 * headings of a Ledger's Budgets & Goals and Bills tables hold their column
 * open instead, so their panel covers no figure (`GOALS_ACTIONS_SPACE` and
 * `GOALS_ACTIONS_PANEL`, #1302).
 */
export const HOVER_ROW_ACTIONS_CELL =
  "[@media(hover:hover)]:w-0 [@media(hover:hover)]:bg-none [@media(hover:hover)]:bg-transparent [@media(hover:hover)]:p-0 [@media(hover:hover)]:shadow-none [@media(hover:hover)]:before:hidden";

/**
 * The panel holding a row's actions: an opaque panel over the row's end, tinted
 * like the hovered row. Hidden until the row is hovered, holds keyboard focus
 * or has a popup open. Keyboard focus means :focus-visible, not :focus-within:
 * a menu closed by a click outside hands focus back to its button, and that
 * must not keep the actions shown (#826 UAT).
 */
export const HOVER_ROW_ACTIONS_PANEL =
  "transition-opacity [@media(hover:hover)]:absolute [@media(hover:hover)]:inset-y-0 [@media(hover:hover)]:right-0 [@media(hover:hover)]:bg-card [@media(hover:hover)]:bg-linear-to-r [@media(hover:hover)]:from-muted/30 [@media(hover:hover)]:to-muted/30 [@media(hover:hover)]:px-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:shadow-[-8px_0_8px_-6px_rgb(0_0_0/0.2)] [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-has-[:focus-visible]:opacity-100 [@media(hover:hover)]:has-data-popup-open:opacity-100";

/**
 * Added to the panel when every button in it is hidden on touch screens
 * (`HIDDEN_ON_TOUCH_SCREENS`) and the row is a flex box: it keeps the empty
 * panel from taking a gap at the row's end there. A button that takes keyboard
 * focus shows over the row's end.
 */
export const EMPTY_ON_TOUCH_SCREENS_PANEL =
  "pointer-coarse:absolute pointer-coarse:inset-y-0 pointer-coarse:right-0 pointer-coarse:bg-card";
