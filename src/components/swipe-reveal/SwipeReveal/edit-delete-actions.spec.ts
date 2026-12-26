import { describe, expect, it, vi } from "vitest";

import { editDeleteActions } from "@/components/swipe-reveal/SwipeReveal/edit-delete-actions";
import { SWIPE_REVEAL_COPY } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal.copy";

describe("editDeleteActions", () => {
  it("puts Edit first and Delete last, in the destructive tone", () => {
    const actions = editDeleteActions({ onDelete: vi.fn(), onEdit: vi.fn() });
    expect(actions.map(({ label, tone }) => [label, tone])).toEqual([
      [SWIPE_REVEAL_COPY.editAction, undefined],
      [SWIPE_REVEAL_COPY.deleteAction, "destructive"],
    ]);
  });

  it("leaves out an action the row doesn't offer", () => {
    expect(
      editDeleteActions({ onDelete: vi.fn() }).map(({ label }) => label),
    ).toEqual([SWIPE_REVEAL_COPY.deleteAction]);
  });

  it("calls the row's own handler", () => {
    const onEdit = vi.fn();
    editDeleteActions({ onEdit })[0]?.onSelect();
    expect(onEdit).toHaveBeenCalledOnce();
  });
});
