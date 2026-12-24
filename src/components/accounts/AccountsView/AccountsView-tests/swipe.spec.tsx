import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  makeAccount,
  renderView,
} from "@/components/accounts/AccountsView/AccountsView-tests/render-view";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import {
  HIDDEN_ON_TOUCH_SCREENS,
  SWIPE_REVEAL_COPY,
} from "@/components/swipe-reveal/SwipeReveal";
import { getSwipeAction } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/get-swipe-action";

afterEach(cleanup);

const checking = makeAccount();

function buttonClass(name: string) {
  return screen.getByRole("button", { name }).className;
}

describe("AccountsView — row actions on touch screens", () => {
  it("hides Edit and Delete on touch screens, which swipe instead", () => {
    renderView({ accounts: [checking] });
    expect(
      buttonClass(ACCOUNTS_PAGE_COPY.editAriaLabel(checking.name)),
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
    expect(
      buttonClass(ACCOUNTS_PAGE_COPY.deleteAriaLabel(checking.name)),
    ).toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("keeps Update balance on the row", () => {
    renderView({ accounts: [checking] });
    expect(
      buttonClass(
        ACCOUNTS_PAGE_COPY.balanceActionAriaLabel({
          isRecorded: false,
          name: checking.name,
        }),
      ),
    ).not.toContain(HIDDEN_ON_TOUCH_SCREENS);
  });

  it("edits the account from the swipe's Edit", () => {
    const onEditAccount = vi.fn();
    renderView({ accounts: [checking], onEditAccount });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.editAction));
    expect(onEditAccount).toHaveBeenCalledWith(checking);
  });

  it("deletes the account from the swipe's Delete", () => {
    const onDeleteAccount = vi.fn();
    renderView({ accounts: [checking], onDeleteAccount });
    fireEvent.click(getSwipeAction(SWIPE_REVEAL_COPY.deleteAction));
    expect(onDeleteAccount).toHaveBeenCalledWith(checking);
  });
});
