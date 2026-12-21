"use client";

import { useQueryClient } from "@tanstack/react-query";

import { CreateLedgerDialog } from "@/components/ledgers/CreateLedgerDialog";
import { useAuth } from "@/hooks/use-auth";
import { useCreateLedger } from "@/hooks/use-create-ledger";
import { invalidateLedgers } from "@/hooks/use-ledgers";
import { useRecordKey } from "@/hooks/use-record-key";
import { isUnclearFailure } from "@/lib/http/request-refused-error";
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
  const uid = user?.uid ?? "";
  const queryClient = useQueryClient();
  const { error, isError, mutateAsync, isPending, reset } =
    useCreateLedger(uid);
  // Every attempt sends the same key, so a retry can't add a second ledger.
  const { key, renew } = useRecordKey();

  const handleSubmit = async (data: CreateLedgerInput): Promise<void> => {
    const ledger = await mutateAsync({ ...data, id: key });
    onCreated(ledger.id);
  };

  // The dialog closes after a create too, so the next ledger gets a new key.
  // Closed after a create that may have been saved, the list shows whether it
  // was.
  const handleClose = () => {
    if (isError && isUnclearFailure(error)) {
      void invalidateLedgers(queryClient, uid);
    }
    reset();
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
