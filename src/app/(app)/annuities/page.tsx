"use client";

import { useState } from "react";

import type {
  AnnuityTab,
  CreateAnnuityInput,
  EditAnnuityInput,
} from "@/components/annuities";
import {
  AnnuityBalanceTrend,
  AnnuityCardTabs,
  AnnuityPaymentHistoryTable,
  CreateAnnuityDialog,
  DeleteAnnuityDialog,
  EditAnnuityDialog,
} from "@/components/annuities";
import {
  ANNUITY_LIST_COPY,
  DELETE_ANNUITY_DIALOG_COPY,
} from "@/components/annuities/copy";
import { PageContainer } from "@/components/app-shell/PageContainer";
import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { Button } from "@/components/ui/button";
import { useAnnuities } from "@/hooks/use-annuities";
import { useAnnuityPayments } from "@/hooks/use-annuity-payments";
import { useAuth } from "@/hooks/use-auth";
import { useDeleteAnnuity } from "@/hooks/use-delete-annuity";
import { useUpdateAnnuity } from "@/hooks/use-update-annuity";
import { isAnnuityFinished } from "@/lib/annuity-term";
import { summarizeActiveAnnuities } from "@/lib/annuity-totals";
import type { Annuity } from "@/lib/firebase/schema/annuities";
import { createAnnuity } from "@/services/annuities";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function AnnuitiesPage() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? "";
  const { annuities, error, isLoading } = useAnnuities(uid);
  const { updateOne, isSubmitting: isUpdating } = useUpdateAnnuity(uid);
  const { deleteOne, isDeleting } = useDeleteAnnuity(uid);

  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [tab, setTab] = useState<AnnuityTab>("active");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingAnnuity, setEditingAnnuity] = useState<Annuity | undefined>(
    undefined,
  );
  const [deletingAnnuity, setDeletingAnnuity] = useState<Annuity | undefined>(
    undefined,
  );
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);

  const now = new Date();
  const activeAnnuities = annuities.filter((a) => !isAnnuityFinished(a, now));
  const finishedAnnuities = annuities.filter((a) => isAnnuityFinished(a, now));
  // The details below follow the shown tab: its selected annuity, else its first.
  const shownAnnuities = tab === "active" ? activeAnnuities : finishedAnnuities;
  const selectedAnnuity =
    shownAnnuities.find((a) => a.id === selectedId) ?? shownAnnuities[0];
  const { error: paymentsError, payments: selectedPayments } =
    useAnnuityPayments(uid, selectedAnnuity?.id ?? "");

  if (authLoading || !user) {
    return null;
  }

  const active = summarizeActiveAnnuities(annuities, now);

  const handleCreate = async (data: CreateAnnuityInput) => {
    await createAnnuity(uid, { ...data, startDate: new Date() });
  };

  const handleSaveEdit = async (data: EditAnnuityInput) => {
    if (!editingAnnuity) return;
    await updateOne(editingAnnuity.id, data);
    setEditingAnnuity(undefined);
  };

  const handleConfirmDelete = async () => {
    if (!deletingAnnuity) return;
    setDeleteError(undefined);
    try {
      await deleteOne(deletingAnnuity.id);
      if (selectedId === deletingAnnuity.id) {
        setSelectedId(undefined);
      }
      setDeletingAnnuity(undefined);
    } catch {
      setDeleteError(DELETE_ANNUITY_DIALOG_COPY.deleteError);
    }
  };

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageBreadcrumb current={ANNUITY_LIST_COPY.title} />
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {ANNUITY_LIST_COPY.title}
          </h1>
          {error === undefined && annuities.length > 0 && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {ANNUITY_LIST_COPY.summaryLine(
                active.count,
                currencyFormatter.format(active.monthlyTotal),
              )}
            </p>
          )}
        </div>
        <Button
          onClick={() => {
            setCreateDialogOpen(true);
          }}
        >
          {ANNUITY_LIST_COPY.newAnnuityButton}
        </Button>
      </div>

      {error !== undefined ? (
        <p role="alert" className="text-sm text-destructive">
          {ANNUITY_LIST_COPY.loadError}
        </p>
      ) : !isLoading && annuities.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {ANNUITY_LIST_COPY.emptyStateMessage}
        </p>
      ) : (
        <>
          <AnnuityCardTabs
            activeAnnuities={activeAnnuities}
            finishedAnnuities={finishedAnnuities}
            selectedId={selectedAnnuity?.id}
            tab={tab}
            onTabChange={setTab}
            onSelect={(annuity) => {
              setSelectedId(annuity.id);
            }}
            onEdit={setEditingAnnuity}
            onDelete={setDeletingAnnuity}
          />

          {paymentsError !== undefined && (
            <p role="alert" className="text-sm text-destructive">
              {ANNUITY_LIST_COPY.paymentsLoadError}
            </p>
          )}

          {selectedAnnuity !== undefined && paymentsError === undefined && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <AnnuityPaymentHistoryTable
                annuity={selectedAnnuity}
                payments={selectedPayments}
              />
              <AnnuityBalanceTrend
                annuity={selectedAnnuity}
                payments={selectedPayments}
              />
            </div>
          )}
        </>
      )}

      <CreateAnnuityDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSubmit={handleCreate}
      />

      {editingAnnuity !== undefined && (
        <EditAnnuityDialog
          open={true}
          onOpenChange={(open) => {
            if (!open && !isUpdating) setEditingAnnuity(undefined);
          }}
          annuity={editingAnnuity}
          onSave={handleSaveEdit}
        />
      )}

      {deletingAnnuity !== undefined && (
        <DeleteAnnuityDialog
          open={true}
          onOpenChange={(open) => {
            if (!open && !isDeleting) {
              setDeletingAnnuity(undefined);
              setDeleteError(undefined);
            }
          }}
          annuity={deletingAnnuity}
          onConfirm={() => {
            void handleConfirmDelete();
          }}
          isDeleting={isDeleting}
          deleteError={deleteError}
        />
      )}
    </PageContainer>
  );
}
