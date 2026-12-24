"use client";

import { useState } from "react";

import { ACCOUNT_DELETION_CARD_COPY } from "@/components/profile/AccountDeletionCard/AccountDeletionCard.copy";
import {
  AccountDeletionDialog,
  type AccountDeletionDialogProps,
} from "@/components/profile/AccountDeletionDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** The dialog's props, less the open state the card keeps itself. */
export type AccountDeletionCardProps = Omit<
  AccountDeletionDialogProps,
  "onOpenChange" | "open"
>;

/** The profile page's last card: deleting the account and all its data. */
export function AccountDeletionCard(props: AccountDeletionCardProps) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="flex flex-col gap-3 border-destructive/40 p-6">
      <h2 className="text-lg font-medium">
        {ACCOUNT_DELETION_CARD_COPY.title}
      </h2>
      <p className="text-sm text-muted-foreground">
        {ACCOUNT_DELETION_CARD_COPY.description}
      </p>
      <div>
        <Button
          type="button"
          variant="destructive"
          onClick={() => {
            setOpen(true);
          }}
        >
          {ACCOUNT_DELETION_CARD_COPY.deleteButton}
        </Button>
      </div>
      <AccountDeletionDialog {...props} open={open} onOpenChange={setOpen} />
    </Card>
  );
}
