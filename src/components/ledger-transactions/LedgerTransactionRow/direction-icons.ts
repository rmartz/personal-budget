import { createLucideIcon, type LucideIconNode } from "lucide-react";

/*
 * Lucide has no arrow curving into or out of an open box, so this pair is
 * drawn in its style: a 24px grid, with its stroke and `currentColor`. Both
 * share one box, wider than tall and open at the top. The arrowhead tells them
 * apart at a glance: inside the box for money in, above it for money out.
 */

const BOX: LucideIconNode = [
  "path",
  { d: "M2 12v6a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-6", key: "box" },
];

/** An arrow curving over and down into an open box: money in. */
export const MoneyInIcon = createLucideIcon("money-in", [
  BOX,
  ["path", { d: "M4 3h2a6 6 0 0 1 6 6v7", key: "shaft" }],
  ["path", { d: "m8 12 4 4 4-4", key: "head" }],
]);

/** An arrow rising out of an open box and curving away: money out. */
export const MoneyOutIcon = createLucideIcon("money-out", [
  BOX,
  ["path", { d: "M12 16v-5a6 6 0 0 1 6-6h3", key: "shaft" }],
  ["path", { d: "m17 1 4 4-4 4", key: "head" }],
]);
