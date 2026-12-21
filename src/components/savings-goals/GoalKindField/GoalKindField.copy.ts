export const GOAL_KIND_FIELD_COPY = {
  confirmButton: "Switch to several purchases",
  confirmCancelButton: "Cancel",
  confirmDescription:
    "This goal has purchases already, so once it takes several purchases it can't go back to one.",
  confirmTitle: "Switch to Several Purchases?",
  label: "Purchases",
  multiHint: "Stays open for more purchases until you close it.",
  multiOption: "Several purchases",
  singleHint: "Closes once its purchase is recorded.",
  singleLockedHint: {
    budget: "A budget refills, so it can't be a single purchase.",
    purchases:
      "It has purchases already, so it can't go back to a single purchase.",
  },
  singleOption: "One purchase",
} as const;
