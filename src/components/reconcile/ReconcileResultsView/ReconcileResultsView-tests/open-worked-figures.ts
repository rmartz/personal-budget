import { fireEvent, screen } from "@testing-library/react";

import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";

/** Opens every card's collapsed worked figures. */
export function openWorkedFigures() {
  for (const trigger of screen.getAllByRole("button", {
    name: COPY.workedFigures,
  })) {
    fireEvent.click(trigger);
  }
}
