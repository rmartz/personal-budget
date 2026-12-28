"use client";

import { Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import { GoalEta } from "@/components/goals/GoalEta";
import {
  HOVER_ROW_ACTIONS_CELL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import { RowChevron } from "@/components/row-chevron/RowChevron";
import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import { EditSavingsGoalDialog } from "@/components/savings-goals/EditSavingsGoalDialog/EditSavingsGoalDialog";
import {
  GOALS_ACTIONS_CELL,
  GOALS_CELL,
  GOALS_NARROW_ONLY,
  GOALS_WIDE_ONLY_CELL,
} from "@/components/savings-goals/goals-table";
import {
  DRAGGING_ROW,
  type RowDrag,
} from "@/components/savings-goals/row-drag";
import { SavingsGoalActionsMenu } from "@/components/savings-goals/SavingsGoalActionsMenu";
import { GoalDeleteDialog } from "@/components/savings-goals/SavingsGoalListItem/GoalDeleteDialog";
import { GoalRowProgress } from "@/components/savings-goals/SavingsGoalListItem/GoalRowProgress";
import { GoalRowTarget } from "@/components/savings-goals/SavingsGoalListItem/GoalRowTarget";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
} from "@/components/swipe-reveal/SwipeReveal";
import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";
import { createDialogHandle } from "@/components/ui/dialog";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import type { GoalOwnEta } from "@/lib/goal-own-eta";
import { computeGoalProgress, isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

export interface SavingsGoalListItemViewProps {
  /**
   * When it is expected to be funded (`ledgerGoalEtas`, #1067), shown under
   * its progress while it still needs funding; a funded goal's progress
   * already reads "Funded".
   */
  eta?: GoalOwnEta;
  goal: FundedGoal;
  /** The goal's ledger: a target above its cash cap shows a warning. */
  ledger?: CashCapLedger;
  /** Its place among the ledger's goals, 1 the first (#1064). */
  rank: number;
  deleteDialogOpen: boolean;
  dropdownOpen?: boolean;
  /** Its drag handle and position, in a list it can be dragged in (#1171). */
  drag?: RowDrag;
  /** Whether a swipe has revealed its actions, kept by its list. */
  swipe: SwipeOpenRowProps;
  onDeleteDialogOpenChange: (open: boolean) => void;
  onDeleteMenuClick: () => void;
  onDeleteConfirm: () => void;
  onEdit: (
    id: string,
    data: { name: string; openingAmount?: number; targetAmount: number },
  ) => Promise<void>;
  /** Loads a goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  /** Deleting removes it as if it never existed (#849). */
  removedOutright?: boolean;
}

/**
 * A goal's row in a ledger's Budgets & Goals table. The whole row opens the
 * goal's page, so it ends in a chevron. On a touch screen a left swipe
 * reveals Edit and Delete, and in a narrow card its progress and target
 * show under its name (#1262).
 */
export function SavingsGoalListItemView({
  eta,
  goal,
  ledger,
  rank,
  deleteDialogOpen,
  dropdownOpen,
  drag,
  swipe,
  onDeleteDialogOpenChange,
  onDeleteMenuClick,
  onDeleteConfirm,
  onEdit,
  onLoadAlreadySaved,
  removedOutright = false,
}: SavingsGoalListItemViewProps) {
  const [editHandle] = useState(createDialogHandle);
  const swipeActions = editDeleteActions({
    onEdit: () => {
      editHandle.open(null);
    },
    onDelete: onDeleteMenuClick,
  });
  const cashCap = ledger?.cashCap;
  const { coveredAmount, owedAmount } = computeGoalProgress(goal);
  const target = currencyFormatter.format(goal.targetAmount);
  const shownEta = eta === undefined || eta.kind === "funded" ? undefined : eta;
  const etaLabel = shownEta !== undefined && (
    <GoalEta
      eta={shownEta}
      className="font-mono text-xs font-normal text-muted-foreground"
    />
  );
  const targetWarning = isTargetAboveCashCap(goal.targetAmount, cashCap) && (
    <GoalCashCapWarning cashCap={cashCap} />
  );

  return (
    // The whole row opens the goal's page (#826 UAT). The goal's name is the
    // real link, for keyboards, screen readers and new-tab clicks; a click
    // anywhere else in the row follows it too, unless it lands on a control
    // or comes through a portal (the menu and dialogs), which React bubbles
    // here although it sits outside the row.
    <SwipeRevealRow
      ref={drag?.setRowRef}
      style={drag?.rowStyle}
      actions={swipeActions}
      open={swipe.open}
      onOpenChange={swipe.onOpenChange}
      className={cn(
        "group cursor-pointer border-b last:border-b-0 hover:bg-muted/30",
        drag?.isDragging === true && DRAGGING_ROW,
      )}
      onClick={(event) => {
        const clicked = event.target as Element;
        if (!event.currentTarget.contains(clicked)) return;
        if (clicked.closest("a, button, input, [role='menuitem']") !== null) {
          return;
        }
        event.currentTarget.querySelector<HTMLAnchorElement>("a")?.click();
      }}
    >
      <td className="w-0 p-0 pl-1">{drag?.handle}</td>
      {/* The # column shows only in a wide card: row order already shows
          priority, and the ledger page's goals column is narrow (#826). */}
      <td
        className={cn(
          GOALS_WIDE_ONLY_CELL,
          "text-center font-mono text-sm text-muted-foreground",
        )}
      >
        {rank}
      </td>
      <td className={cn(GOALS_CELL, "font-medium")}>
        {/* Its own icon, beside the budget rows' wallet (#1037 UAT). */}
        <span className="inline-flex items-center gap-2">
          <Target
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">
            {SAVINGS_GOAL_LIST_ITEM_COPY.screenReaderPrefix}
          </span>
          <Link href={`/goals/${goal.id}/purchase`} className="hover:underline">
            {goal.name}
          </Link>
        </span>
        <div
          className={cn(GOALS_NARROW_ONLY, "flex-col items-start gap-1")}
          data-goal-narrow-details
        >
          <GoalRowProgress goal={goal} narrow />
          <span className="inline-flex items-center gap-1 font-mono text-xs font-normal text-muted-foreground">
            {targetWarning}
            {SAVINGS_GOAL_LIST_ITEM_COPY.narrowTargetLabel({ amount: target })}
          </span>
          {etaLabel}
        </div>
      </td>
      <td className={cn(GOALS_CELL, "text-right font-mono text-sm")}>
        {currencyFormatter.format(coveredAmount)}
      </td>
      <td className={GOALS_WIDE_ONLY_CELL}>
        <div className="flex flex-col items-start gap-1">
          <GoalRowProgress goal={goal} />
          {etaLabel}
        </div>
      </td>
      <td
        className={cn(GOALS_WIDE_ONLY_CELL, "text-right font-mono text-sm")}
        data-goal-target
      >
        <GoalRowTarget target={target} warning={targetWarning} />
      </td>
      {/* Pinned to the right edge of a scrolling goals table (#826). With a
          pointer that can hover, the cell takes no width but its chevron's:
          the actions float over the row's end on an opaque panel, tinted
          like the hovered row, only while the row is hovered, holds
          keyboard focus or has its menu open. Keyboard focus means
          :focus-visible, not :focus-within: closing the menu hands focus
          back to the ⋯ button, and after a click outside that must not keep
          the actions shown (#826 UAT). Touch screens swipe to the actions,
          so they show just the chevron, the buttons kept for keyboards and
          screen readers. */}
      <td
        className={cn(GOALS_ACTIONS_CELL, "px-1 py-3", HOVER_ROW_ACTIONS_CELL)}
        data-goals-actions-cell
      >
        <div className="flex items-center">
          <div
            className={cn("flex items-center gap-1", HOVER_ROW_ACTIONS_PANEL)}
            data-goal-actions
          >
            <EditSavingsGoalDialog
              goal={goal}
              ledger={ledger}
              loadAlreadySaved={
                onLoadAlreadySaved === undefined
                  ? undefined
                  : () => onLoadAlreadySaved(goal)
              }
              handle={editHandle}
              triggerClassName={HIDDEN_ON_TOUCH_SCREENS}
              onSave={onEdit}
            />
            <SavingsGoalActionsMenu
              open={dropdownOpen}
              triggerClassName={HIDDEN_ON_TOUCH_SCREENS}
              onDeleteMenuClick={onDeleteMenuClick}
            />
            <GoalDeleteDialog
              open={deleteDialogOpen}
              owedAmount={owedAmount}
              removedOutright={removedOutright}
              onConfirm={onDeleteConfirm}
              onOpenChange={onDeleteDialogOpenChange}
            />
          </div>
          <RowChevron className="mx-2" />
        </div>
      </td>
    </SwipeRevealRow>
  );
}
