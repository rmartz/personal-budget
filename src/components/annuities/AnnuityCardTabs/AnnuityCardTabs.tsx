"use client";

import { AnnuityCard } from "@/components/annuities/AnnuityCard";
import { ANNUITY_LIST_COPY } from "@/components/annuities/copy";
import { TabsList, TabsPanel, TabsRoot, TabsTab } from "@/components/ui/tabs";
import type { Annuity } from "@/lib/firebase/schema/annuities";

export type AnnuityTab = "active" | "finished";

export interface AnnuityCardTabsProps {
  activeAnnuities: Annuity[];
  finishedAnnuities: Annuity[];
  /** The annuity whose details show below the cards. */
  selectedId?: string;
  tab: AnnuityTab;
  onTabChange: (tab: AnnuityTab) => void;
  onSelect: (annuity: Annuity) => void;
  onEdit: (annuity: Annuity) => void;
  onDelete: (annuity: Annuity) => void;
}

interface AnnuityCardGridProps {
  annuities: Annuity[];
  emptyMessage: string;
  selectedId?: string;
  onSelect: (annuity: Annuity) => void;
  onEdit: (annuity: Annuity) => void;
  onDelete: (annuity: Annuity) => void;
}

function AnnuityCardGrid({
  annuities,
  emptyMessage,
  selectedId,
  onSelect,
  onEdit,
  onDelete,
}: AnnuityCardGridProps) {
  return annuities.length === 0 ? (
    <p className="py-8 text-center text-muted-foreground">{emptyMessage}</p>
  ) : (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {annuities.map((annuity) => (
        <AnnuityCard
          key={annuity.id}
          annuity={annuity}
          isSelected={annuity.id === selectedId}
          onSelect={() => {
            onSelect(annuity);
          }}
          onEdit={() => {
            onEdit(annuity);
          }}
          onDelete={() => {
            onDelete(annuity);
          }}
        />
      ))}
    </div>
  );
}

/**
 * Active annuities, with finished ones kept on a tab of their own, as the
 * Goals page keeps completed goals.
 */
export function AnnuityCardTabs({
  activeAnnuities,
  finishedAnnuities,
  selectedId,
  tab,
  onTabChange,
  onSelect,
  onEdit,
  onDelete,
}: AnnuityCardTabsProps) {
  const cardHandlers = { onDelete, onEdit, onSelect, selectedId };
  return (
    <TabsRoot
      value={tab}
      onValueChange={(value) => {
        onTabChange(value === "finished" ? "finished" : "active");
      }}
      className="flex flex-col gap-4"
    >
      <TabsList>
        <TabsTab value="active">
          {ANNUITY_LIST_COPY.activeTab(activeAnnuities.length)}
        </TabsTab>
        <TabsTab value="finished">
          {ANNUITY_LIST_COPY.finishedTab(finishedAnnuities.length)}
        </TabsTab>
      </TabsList>
      <TabsPanel value="active">
        <AnnuityCardGrid
          annuities={activeAnnuities}
          emptyMessage={ANNUITY_LIST_COPY.activeEmptyMessage}
          {...cardHandlers}
        />
      </TabsPanel>
      <TabsPanel value="finished">
        <AnnuityCardGrid
          annuities={finishedAnnuities}
          emptyMessage={ANNUITY_LIST_COPY.finishedEmptyMessage}
          {...cardHandlers}
        />
      </TabsPanel>
    </TabsRoot>
  );
}
