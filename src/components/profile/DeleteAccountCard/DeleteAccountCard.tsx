"use client";

import { useState } from "react";

import { DELETE_ACCOUNT_CARD_COPY } from "@/components/profile/DeleteAccountCard/DeleteAccountCard.copy";
import {
  DeleteAccountDialog,
  type DeleteAccountDialogProps,
} from "@/components/profile/DeleteAccountDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export type DeleteAccountCardProps = Omit<
  DeleteAccountDialogProps,
  "onOpenChange" | "open"
>;

/** The profile page's last card: deleting the account and all its data. */
export function DeleteAccountCard(props: DeleteAccountCardProps) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="flex flex-col gap-3 border-destructive/40 p-6">
      <h2 className="text-lg font-medium">{DELETE_ACCOUNT_CARD_COPY.title}</h2>
      <p className="text-sm text-muted-foreground">
        {DELETE_ACCOUNT_CARD_COPY.description}
      </p>
      <div>
        <Button
          type="button"
          variant="destructive"
          onClick={() => {
            setOpen(true);
          }}
        >
          {DELETE_ACCOUNT_CARD_COPY.deleteButton}
        </Button>
      </div>
      <DeleteAccountDialog {...props} open={open} onOpenChange={setOpen} />
    </Card>
  );
}
