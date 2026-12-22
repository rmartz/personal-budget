"use client";

import { Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import {
  GOAL_OVERSPENT_BAR_COPY,
  GOAL_OWED_COPY,
} from "@/components/goals/copy";
import { goalBarParts, goalBarSegments } from "@/components/goals/goal-bar";
import { goalBarValueText } from "@/components/goals/goal-bar-value-text";
import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  HOVER_ROW_ACTIONS_CELL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import { EditSavingsGoalDialog } from "@/components/savings-goals/EditSavingsGoalDialog/EditSavingsGoalDialog";
import { SavingsGoalActionsMenu } from "@/components/savings-goals/SavingsGoalActionsMenu";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { computeGoalProgress, isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

/**
 * How far a focused control in a scrolling cell must stay from the goals
 * table's right edge to clear the pinned actions column: about that column's
 * width (88-96px) plus its shadow.
 */
const PINNED_ACTIONS_CLEARANCE_PX = 104;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const PROGRESS_LABEL = "whitespace-nowrap font-mono text-xs";
const WARNING_TEXT = "font-medium text-amber-700 dark:text-amber-400";

export interface SavingsGoalListItemViewProps {
  goal: FundedGoal;
  /** The goal's ledger: a target above its cash cap shows a warning. */
  ledger?: CashCapLedger;
  deleteDialogOpen: boolean;
  dropdownOpen?: boolean;
  isFirst: boolean;
  isLast: boolean;
  prevGoalId: string | undefined;
  nextGoalId: string | undefined;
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
  onReorder: (goalId: string, swapWithId: string) => void;
  /** A swap is still saving: the move items are disabled (#864). */
  reorderDisabled?: boolean;
}

export function SavingsGoalListItemView({
  goal,
  ledger,
  deleteDialogOpen,
  dropdownOpen,
  isFirst,
  isLast,
  prevGoalId,
  nextGoalId,
  onDeleteDialogOpenChange,
  onDeleteMenuClick,
  onDeleteConfirm,
  onEdit,
  onLoadAlreadySaved,
  onReorder,
  removedOutright = false,
  reorderDisabled = false,
}: SavingsGoalListItemViewProps) {
  const cashCap = ledger?.cashCap;
  const progress = computeGoalProgress(goal);
  const { coveredAmount, fundedPercent, standing } = progress;
  const isOverspent = standing === "overspent";
  const isOwed = progress.owedAmount > 0;
  const segments = goalBarSegments(progress, goal.targetAmount);
  const valueText = goalBarValueText(
    goalBarParts(progress, goal.targetAmount),
    progress.overTargetAmount,
  );
  const progressLabel =
    standing === "funded"
      ? SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel
      : `${fundedPercent.toString()}%`;

  return (
    // The whole row opens the goal's page (#826 UAT). The goal's name is the
    // real link, for keyboards, screen readers and new-tab clicks; a click
    // anywhere else in the row follows it too, unless it lands on a control
    // or comes through a portal (the menu and dialogs), which React bubbles
    // here although it sits outside the row.
    <tr
      className="group cursor-pointer border-b last:border-b-0 hover:bg-muted/30"
      onClick={(event) => {
        const target = event.target as Element;
        if (!event.currentTarget.contains(target)) return;
        if (target.closest("a, button, input, [role='menuitem']") !== null) {
          return;
        }
        event.currentTarget.querySelector<HTMLAnchorElement>("a")?.click();
      }}
    >
      {/* The # column shows only in a wide card: row order already shows
          priority, and the ledger page's goals column is narrow (#826). */}
      <td className="hidden px-3 py-3 @xl:px-4 text-center font-mono text-sm text-muted-foreground @xl:table-cell">
        {goal.priority}
      </td>
      <td className="px-3 py-3 @xl:px-4 font-medium">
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
      </td>
      <td className="px-3 py-3 @xl:px-4 text-right font-mono text-sm">
        {currencyFormatter.format(coveredAmount)}
      </td>
      <td className="px-3 py-3 @xl:px-4">
        {/* "Spent ahead" sits under the bar, not beside it, so it adds no
            width to this column over a percentage: the goals table already
            scrolls sideways in a narrow card (#826). */}
        <div
          className={cn(
            "flex",
            isOwed && !isOverspent
              ? "flex-col items-start gap-1"
              : "items-center gap-2",
          )}
          data-goal-progress
        >
          <Bar
            value={segments.funded}
            owed={segments.owed}
            overspent={segments.owedPastTarget}
            aria-valuetext={valueText}
            className="min-w-12 max-w-24"
          />
          {isOverspent ? (
            // Past its target, that is the warning, whatever is still ahead.
            <InfoTooltip
              label={
                isOwed ? GOAL_OWED_COPY.hint : GOAL_OVERSPENT_BAR_COPY.hint
              }
              variant="warning"
              className={cn(PROGRESS_LABEL, WARNING_TEXT)}
            >
              <span>{SAVINGS_GOAL_LIST_ITEM_COPY.overspentLabel}</span>
            </InfoTooltip>
          ) : isOwed ? (
            <InfoTooltip
              label={GOAL_OWED_COPY.hint}
              // Wraps onto two lines, so it is never wider than a bar and a
              // percentage side by side.
              className="font-mono text-xs text-muted-foreground"
            >
              <span>{SAVINGS_GOAL_LIST_ITEM_COPY.owedLabel}</span>
            </InfoTooltip>
          ) : (
            <span className={cn(PROGRESS_LABEL, "text-muted-foreground")}>
              {progressLabel}
            </span>
          )}
        </div>
      </td>
      <td className="px-3 py-3 @xl:px-4 text-right font-mono text-sm">
        {/* A focused cash cap warning can sit under the pinned actions
            column, which focus alone doesn't scroll clear of (#826). Scroll
            the goals table sideways until it clears that column. Only the
            table moves: scrollIntoView would also scroll the page, as when
            the window regains focus. */}
        <span
          className="inline-flex items-center justify-end gap-1"
          onFocus={(event) => {
            const scroller = event.target.closest("[data-goals-scroller]");
            if (scroller === null) return;
            const hidden =
              event.target.getBoundingClientRect().right +
              PINNED_ACTIONS_CLEARANCE_PX -
              scroller.getBoundingClientRect().right;
            if (hidden > 0) scroller.scrollLeft += hidden;
          }}
        >
          {isTargetAboveCashCap(goal.targetAmount, cashCap) && (
            <GoalCashCapWarning cashCap={cashCap} />
          )}
          {currencyFormatter.format(goal.targetAmount)}
        </span>
      </td>
      {/* Pinned to the right edge of the scrolling goals table (#826).
          With a pointer that can hover, the cell takes no width: the
          actions float over the row's end on an opaque panel, tinted like
          the hovered row, only while the row is hovered, holds keyboard
          focus or has its menu open. Keyboard focus means :focus-visible,
          not :focus-within: closing the menu hands focus back to the ⋯
          button, and after a click outside that must not keep the actions
          shown (#826 UAT). Touch screens can't hover, so they keep a narrow
          cell with just the menu; the pencil's edit is on the goal's page,
          which a tap on the row opens (#826 UAT). */}
      <td
        className={cn(
          "sticky right-0 bg-card px-1 py-3 shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.2)]",
          HOVER_ROW_ACTIONS_CELL,
        )}
      >
        <div
          className={cn("flex items-center gap-1", HOVER_ROW_ACTIONS_PANEL)}
          data-goal-actions
        >
          <span className="hidden [@media(hover:hover)]:contents">
            <EditSavingsGoalDialog
              goal={goal}
              ledger={ledger}
              loadAlreadySaved={
                onLoadAlreadySaved === undefined
                  ? undefined
                  : () => onLoadAlreadySaved(goal)
              }
              onSave={onEdit}
            />
          </span>
          <SavingsGoalActionsMenu
            goal={goal}
            open={dropdownOpen}
            prevGoalId={isFirst ? undefined : prevGoalId}
            nextGoalId={isLast ? undefined : nextGoalId}
            onDeleteMenuClick={onDeleteMenuClick}
            onReorder={onReorder}
            reorderDisabled={reorderDisabled}
          />
          <AlertDialogRoot
            open={deleteDialogOpen}
            onOpenChange={onDeleteDialogOpenChange}
          >
            <AlertDialogPortal>
              <AlertDialogBackdrop />
              <AlertDialogPopup>
                <AlertDialogTitle>
                  {SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmTitle}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {isOwed
                    ? SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmOwed(
                        currencyFormatter.format(progress.owedAmount),
                      )
                    : removedOutright
                      ? SAVINGS_GOAL_LIST_ITEM_COPY.deleteNewDescription
                      : SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmDescription}
                </AlertDialogDescription>
                <div className="mt-6 flex justify-end gap-3">
                  <AlertDialogClose>
                    {SAVINGS_GOAL_LIST_ITEM_COPY.deleteCancelButton}
                  </AlertDialogClose>
                  <Button variant="destructive" onClick={onDeleteConfirm}>
                    {SAVINGS_GOAL_LIST_ITEM_COPY.deleteConfirmButton}
                  </Button>
                </div>
              </AlertDialogPopup>
            </AlertDialogPortal>
          </AlertDialogRoot>
        </div>
      </td>
    </tr>
  );
}

interface SavingsGoalListItemProps {
  goal: FundedGoal;
  ledger?: CashCapLedger;
  isFirst: boolean;
  isLast: boolean;
  prevGoalId: string | undefined;
  nextGoalId: string | undefined;
  onDelete: (id: string) => void;
  onEdit: (
    id: string,
    data: { name: string; openingAmount?: number; targetAmount: number },
  ) => Promise<void>;
  /** Loads a goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  /** Deleting removes it as if it never existed (#849). */
  removedOutright?: boolean;
  onReorder: (goalId: string, swapWithId: string) => Promise<void>;
  reorderDisabled?: boolean;
}

export function SavingsGoalListItem({
  goal,
  ledger,
  isFirst,
  isLast,
  prevGoalId,
  nextGoalId,
  onDelete,
  onEdit,
  onLoadAlreadySaved,
  onReorder,
  removedOutright = false,
  reorderDisabled = false,
}: SavingsGoalListItemProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  function handleDeleteMenuClick() {
    setDeleteDialogOpen(true);
  }

  function handleDeleteConfirm() {
    setDeleteDialogOpen(false);
    onDelete(goal.id);
  }

  async function handleReorder(goalId: string, swapWithId: string) {
    try {
      await onReorder(goalId, swapWithId);
    } catch {
      toast.error(SAVINGS_GOAL_LIST_ITEM_COPY.reorderFailedToast);
    }
  }

  return (
    <SavingsGoalListItemView
      goal={goal}
      ledger={ledger}
      deleteDialogOpen={deleteDialogOpen}
      isFirst={isFirst}
      isLast={isLast}
      prevGoalId={prevGoalId}
      nextGoalId={nextGoalId}
      onDeleteDialogOpenChange={setDeleteDialogOpen}
      onDeleteMenuClick={handleDeleteMenuClick}
      onDeleteConfirm={handleDeleteConfirm}
      onEdit={onEdit}
      onLoadAlreadySaved={onLoadAlreadySaved}
      onReorder={(goalId, swapWithId) => {
        void handleReorder(goalId, swapWithId);
      }}
      removedOutright={removedOutright}
      reorderDisabled={reorderDisabled}
    />
  );
}
