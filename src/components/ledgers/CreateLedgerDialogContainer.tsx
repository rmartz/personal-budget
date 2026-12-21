"use client";

import { CreateLedgerDialog } from "@/components/ledgers/CreateLedgerDialog";
import { useAuth } from "@/hooks/use-auth";
import { useCreateLedger } from "@/hooks/use-create-ledger";
import { useRecordKey } from "@/hooks/use-record-key";
import type { CreateLedgerInput } from "@/lib/types";

export interface CreateLedgerDialogContainerProps {
  open: boolean;
  onClose: () => void;
  onCreated: (ledgerId: string) => void;
}

export function CreateLedgerDialogContainer({
  open,
  onClose,
  onCreated,
}: CreateLedgerDialogContainerProps) {
  const { user } = useAuth();
  const { mutateAsync, isPending } = useCreateLedger(user?.uid ?? "");
  // Every attempt sends the same key, so a retry can't add a second ledger.
  const { key, renew } = useRecordKey();

  const handleSubmit = async (data: CreateLedgerInput): Promise<void> => {
    const ledger = await mutateAsync({ ...data, id: key });
    onCreated(ledger.id);
  };

  // The dialog closes after a create too, so the next ledger gets a new key.
  const handleClose = () => {
    renew();
    onClose();
  };

  return (
    <CreateLedgerDialog
      open={open}
      onSubmit={handleSubmit}
      onClose={handleClose}
      isSubmitting={isPending}
    />
  );
}
