import { fireEvent, screen } from "@testing-library/react";

import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";

/** Opens every card's collapsed worked figures. */
export function openWorkedFigures() {
  // Each is named for its card: "Worked figures Investments".
  for (const trigger of screen.getAllByRole("button", {
    name: (name) => name.startsWith(COPY.workedFigures),
  })) {
    fireEvent.click(trigger);
  }
}
