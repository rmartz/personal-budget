import { createLucideIcon } from "lucide-react";

/*
 * Lucide has no arrow curving into or out of a box, only straight ones
 * (`square-arrow-right-enter`), so this pair is drawn in its style: a 24px
 * grid, with its stroke and `currentColor`. The arrow sits to the left of the
 * box, and its head is inside the box for money in, outside it for money out.
 */

/** An arrow curving into a box: money in. */
export const MoneyInIcon = createLucideIcon("money-in", [
  [
    "path",
    {
      d: "M10 8V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-1",
      key: "box",
    },
  ],
  ["path", { d: "M2 4v4a5 5 0 0 0 5 5h10", key: "shaft" }],
  ["path", { d: "m14 10 3 3-3 3", key: "head" }],
]);

/** An arrow curving out of a box: money out. */
export const MoneyOutIcon = createLucideIcon("money-out", [
  [
    "path",
    {
      d: "M10 6V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-3",
      key: "box",
    },
  ],
  ["path", { d: "M17 11H9a5 5 0 0 0-5 5v4", key: "shaft" }],
  ["path", { d: "m1 17 3 3 3-3", key: "head" }],
]);
