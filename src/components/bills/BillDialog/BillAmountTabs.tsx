"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { TabsList, TabsPanel, TabsRoot, TabsTab } from "@/components/ui/tabs";

export interface BillAmountTabsProps {
  idPrefix: string;
  /** The one amount both tabs edit. */
  amount: string;
  error: string | undefined;
  isFixed: boolean;
  onAmountChange: (amount: string) => void;
  onIsFixedChange: (isFixed: boolean) => void;
}

const TABS = [
  {
    hint: COPY.fixedHint,
    label: COPY.amountLabel,
    tab: COPY.fixedLabel,
    value: "fixed",
  },
  {
    hint: COPY.estimatedAmountHint,
    label: COPY.estimatedAmountLabel,
    tab: COPY.variesLabel,
    value: "varies",
  },
] as const;

/**
 * A Bill's amount, on a tab for one that is the same every time and a tab
 * for one that varies, whose amount is an estimate (#1340). Changing tabs
 * keeps the amount typed.
 */
export function BillAmountTabs({
  idPrefix,
  amount,
  error,
  isFixed,
  onAmountChange,
  onIsFixedChange,
}: BillAmountTabsProps) {
  return (
    <TabsRoot
      value={isFixed ? "fixed" : "varies"}
      onValueChange={(value) => {
        onIsFixedChange(value === "fixed");
      }}
      className="flex flex-col gap-3 rounded-lg border p-3 pt-1"
    >
      <TabsList aria-label={COPY.amountTabsLabel}>
        {TABS.map(({ tab, value }) => (
          <TabsTab key={value} value={value}>
            {tab}
          </TabsTab>
        ))}
      </TabsList>
      {TABS.map(({ hint, label, value }) => (
        <TabsPanel key={value} value={value}>
          <GoalFormField
            // Each tab's own: both are in the page while one replaces the other.
            id={`${idPrefix}-${value}-amount`}
            label={label}
            currency
            value={amount}
            error={error}
            aria-describedby={`${idPrefix}-${value}-hint`}
            note={
              <p
                id={`${idPrefix}-${value}-hint`}
                className="text-xs text-muted-foreground"
              >
                {hint}
              </p>
            }
            onValueChange={onAmountChange}
          />
        </TabsPanel>
      ))}
    </TabsRoot>
  );
}
