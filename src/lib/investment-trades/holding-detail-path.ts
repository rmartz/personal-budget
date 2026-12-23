/** The path of a holding's own page, with its trades and values (#1080). */
export function holdingDetailPath(holdingId: string): string {
  return `/investments/${encodeURIComponent(holdingId)}`;
}
