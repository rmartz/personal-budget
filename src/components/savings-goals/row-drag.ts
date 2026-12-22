import type { CSSProperties, ReactNode } from "react";

/**
 * What a goal or budget row needs to be dragged within its group (#1171):
 * the list's sortable row hands it over, and a row shown on its own has
 * none.
 */
export interface RowDrag {
  /** The row's `<tr>`, which moves while dragged. */
  setRowRef: (element: HTMLElement | null) => void;
  /**
   * The row is the one being dragged: it is drawn above the rows it passes
   * (`DRAGGING_ROW`).
   */
  isDragging: boolean;
  /** Where the row sits while dragged, or slides to while another is. */
  rowStyle: CSSProperties;
  /** The drag handle, for the row's first cell. */
  handle: ReactNode;
}

/** The classes a row takes while it is the one dragged. */
export const DRAGGING_ROW = "relative z-10 bg-card shadow-md";
