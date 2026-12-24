"use client";

import { MoreHorizontal } from "lucide-react";
import { useState } from "react";

import { LEDGER_LIST_ITEM_COPY } from "@/components/ledgers/copy";
import { DeleteLedgerDialog } from "@/components/ledgers/DeleteLedgerDialog";
import { EditLedgerDialog } from "@/components/ledgers/EditLedgerDialog";
import { HIDDEN_ON_TOUCH_SCREENS } from "@/components/swipe-reveal/SwipeReveal";
import { createDialogHandle, type DialogHandle } from "@/components/ui/dialog";
import {
  DropdownMenuItem,
  DropdownMenuPopup,
  DropdownMenuPortal,
  DropdownMenuPositioner,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { StartingParts } from "@/lib/ledgers/starting-balance";
import type { Ledger, UpdateLedgerInput } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface LedgerRowActionsViewProps {
  /** The user has no other ledger. */
  isOnlyLedger?: boolean;
  ledger: Ledger;
  onEdit: (id: string, data: UpdateLedgerInput) => Promise<void>;
  /** Loads a ledger's starting balance parts for Edit ledger (#849). */
  onLoadStarting?: (ledger: Ledger) => Promise<StartingParts | undefined>;
  deleteDialogOpen: boolean;
  onDeleteDialogOpenChange: (open: boolean) => void;
  onDeleteMenuClick: () => void;
  onDeleteConfirm: () => void;
  /**
   * Opens Edit ledger, for a row that offers Edit somewhere besides the
   * menu (the phone list's swipe actions). Without it the view keeps its
   * own.
   */
  editHandle?: DialogHandle;
  /**
   * Hide the "…" button on touch screens, where a swipe offers the same
   * actions, keeping it for the keyboard and screen readers.
   */
  menuHiddenOnTouch?: boolean;
}

/**
 * A ledger's "…" menu with Edit and Delete, always shown, so they can be
 * reached on touch screens as well as with a mouse (#1090). Edit sits in the
 * menu too, so the row's one other control is its chevron, which shows that
 * the row opens the Ledger (#1207). Used by both the Ledgers table and its
 * phone list.
 */
export function LedgerRowActionsView({
  isOnlyLedger = false,
  ledger,
  onEdit,
  onLoadStarting,
  deleteDialogOpen,
  onDeleteDialogOpenChange,
  onDeleteMenuClick,
  onDeleteConfirm,
  editHandle: givenEditHandle,
  menuHiddenOnTouch = false,
}: LedgerRowActionsViewProps) {
  // Opens Edit ledger from the menu, which closes as the dialog opens.
  const [ownEditHandle] = useState(createDialogHandle);
  const editHandle = givenEditHandle ?? ownEditHandle;
  return (
    <div className="flex items-center justify-end">
      <EditLedgerDialog
        handle={editHandle}
        ledgerId={ledger.id}
        initialName={ledger.name}
        initialCashCap={ledger.cashCap}
        loadStarting={onLoadStarting && (() => onLoadStarting(ledger))}
        onSave={onEdit}
      />
      <DropdownMenuRoot>
        <DropdownMenuTrigger
          aria-label={LEDGER_LIST_ITEM_COPY.overflowMenuLabel}
          className={cn(
            "inline-flex size-8 items-center justify-center rounded-md hover:bg-muted",
            menuHiddenOnTouch && HIDDEN_ON_TOUCH_SCREENS,
          )}
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
          <DropdownMenuPositioner align="end">
            <DropdownMenuPopup>
              <DropdownMenuItem
                onClick={() => {
                  editHandle.open(null);
                }}
              >
                {LEDGER_LIST_ITEM_COPY.editMenuLabel}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive hover:bg-destructive/10 data-[highlighted]:bg-destructive/10"
                onClick={onDeleteMenuClick}
              >
                {LEDGER_LIST_ITEM_COPY.deleteMenuLabel}
              </DropdownMenuItem>
            </DropdownMenuPopup>
          </DropdownMenuPositioner>
        </DropdownMenuPortal>
      </DropdownMenuRoot>
      <DeleteLedgerDialog
        isOnlyLedger={isOnlyLedger}
        open={deleteDialogOpen}
        onOpenChange={onDeleteDialogOpenChange}
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}

export interface LedgerRowActionsProps {
  isOnlyLedger?: boolean;
  ledger: Ledger;
  onEdit: (id: string, data: UpdateLedgerInput) => Promise<void>;
  /** Loads a ledger's starting balance parts for Edit ledger (#849). */
  onLoadStarting?: (ledger: Ledger) => Promise<StartingParts | undefined>;
  onDelete: (id: string) => void;
}

/** {@link LedgerRowActionsView} with its delete confirmation's state. */
export function LedgerRowActions({
  isOnlyLedger = false,
  ledger,
  onEdit,
  onLoadStarting,
  onDelete,
}: LedgerRowActionsProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  return (
    <LedgerRowActionsView
      isOnlyLedger={isOnlyLedger}
      ledger={ledger}
      onEdit={onEdit}
      onLoadStarting={onLoadStarting}
      deleteDialogOpen={deleteDialogOpen}
      onDeleteDialogOpenChange={setDeleteDialogOpen}
      onDeleteMenuClick={() => {
        setDeleteDialogOpen(true);
      }}
      onDeleteConfirm={() => {
        setDeleteDialogOpen(false);
        onDelete(ledger.id);
      }}
    />
  );
}
