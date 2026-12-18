export const DASHBOARD_CARD_COPY = {
  loadError: "Couldn't load these figures. Refresh to try again.",
  loading: (title: string) => `Loading ${title}`,
  outOfDate: "Couldn't refresh, so these figures may be out of date.",
} as const;
