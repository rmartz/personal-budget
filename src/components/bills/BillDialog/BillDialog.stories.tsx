import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { ADVANCED_SECTION_COPY } from "@/components/advanced-section/AdvancedSection";
import { BILL_DIALOG_COPY, BillDialog } from "@/components/bills/BillDialog";
import type { MonthEndDueDay } from "@/components/bills/BillDialog/bill-form-schedule";
import { BillNextDueField } from "@/components/bills/BillDialog/BillNextDueField";
import { optionalLabelText } from "@/components/field-label/FieldLabel";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const meta = {
  title: "Bills/BillDialog",
  component: BillDialog,
  args: {
    open: true,
    accounts: [],
    cards: [],
    freeMoney: 300,
    onOpenChange: fn(),
    onSubmit: fn(() => Promise.resolve()),
  },
} satisfies Meta<typeof BillDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const payFrom = {
  accounts: [
    {
      id: "thrift",
      name: "Thrift Checking",
      tier: ReconciliationAccountTier.ShortTerm,
    },
  ],
  cards: [{ id: "store", name: "Store Card" }],
};

export const New: Story = { args: payFrom };

/** Added away from a Ledger's page, so it asks for the Ledger. */
export const NewChoosingLedger: Story = {
  args: {
    freeMoney: undefined,
    ledgerChoice: {
      ledgerId: undefined,
      ledgers: [
        { id: "home", name: "Home" },
        { id: "household", name: "Household" },
      ],
      onLedgerIdChange: fn(),
    },
  },
};

/** The tab for a Bill whose amount varies. */
export const NewVaries: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole("tab", { name: BILL_DIALOG_COPY.variesLabel }),
    );
    await expect(
      body.getByText(BILL_DIALOG_COPY.estimatedAmountHint),
    ).toBeDefined();
  },
};

/**
 * A $600 Bill due every 6 months: "Already set aside" defaults to what it
 * would hold on its steady schedule, capped at the free money.
 */
export const NewEverySixMonths: Story = {
  args: { freeMoney: 120 },
  play: async ({ canvasElement }) => {
    // The dialog renders in a portal, so look in the body.
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.type(
      body.getByLabelText(BILL_DIALOG_COPY.nameLabel),
      "Car Insurance",
    );
    await userEvent.type(
      body.getByLabelText(BILL_DIALOG_COPY.amountLabel),
      "600",
    );
    await userEvent.selectOptions(
      body.getByLabelText(BILL_DIALOG_COPY.repeatLabel),
      "halfYear",
    );
    await expect(body.getByLabelText(BILL_DIALOG_COPY.repeatLabel)).toHaveValue(
      "halfYear",
    );
  },
};

export const Edit: Story = {
  args: {
    bill: {
      cadence: { anchorOn: "2026-12-01", every: 2, unit: "week" },
      isFixed: false,
      name: "Phone",
      periodAmount: 60,
    },
    freeMoney: undefined,
    projectedFrom: () => ({ projectedFromAmount: 40 }),
  },
};

/** A new day for a Bill with an edited payment says that payment goes. */
export const EditReplacingEditedPayment: Story = {
  args: {
    bill: {
      cadence: { anchorOn: "2026-12-01", every: 1, unit: "month" },
      isFixed: false,
      name: "Electricity",
      periodAmount: 90,
    },
    editedUpcomingCount: 1,
    freeMoney: undefined,
    projectedFrom: () => ({ projectedFromAmount: 90 }),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.selectOptions(
      await body.findByLabelText(BILL_DIALOG_COPY.repeatLabel),
      BILL_DIALOG_COPY.repeatOptions.quarter,
    );
    await expect(
      body.getByText(BILL_DIALOG_COPY.replansPayments({ edited: 1 })),
    ).toBeDefined();
  },
};

export const EditTwiceAMonth: Story = {
  args: {
    bill: {
      cadence: {
        anchorOn: "2026-12-01",
        every: 1,
        secondDay: 15,
        unit: "twiceMonthly",
      },
      isFixed: true,
      name: "Childcare",
      periodAmount: 400,
    },
    freeMoney: undefined,
    projectedFrom: () => ({ projectedFromAmount: 0 }),
  },
};

/** A monthly Bill's optional fields, open; collapsed, a line says their values. */
export const NewAdvancedOpen: Story = {
  args: payFrom,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole("button", { name: ADVANCED_SECTION_COPY.title }),
    );
    await expect(
      body.getByLabelText(optionalLabelText(BILL_DIALOG_COPY.nextDueLabel)),
    ).toBeDefined();
  },
};

/** An edited monthly Bill's day and payer, said without opening Advanced. */
export const EditMonthly: Story = {
  args: {
    ...payFrom,
    bill: {
      cadence: { anchorOn: "2026-12-01", every: 1, unit: "month" },
      isFixed: true,
      name: "Rent",
      payingAccountId: "thrift",
      periodAmount: 1800,
    },
    freeMoney: undefined,
    projectedFrom: () => ({ projectedFromAmount: 1800 }),
  },
};

/** "Next due" alone: the dialog works out its date from today. */
function renderMonthEndDay(monthEndDay: MonthEndDueDay) {
  return (
    <BillNextDueField
      idPrefix="bill"
      firstDue="2027-02-28"
      defaultFirstDue={undefined}
      monthEndDay={monthEndDay}
      error={undefined}
      onFirstDueChange={fn()}
    />
  );
}

/** A Bill due on the 31st whose next payment is on February 28th says so. */
export const NextDueOnShorterMonthsEnd: Story = {
  render: () => renderMonthEndDay({ day: 31, kind: "kept" }),
};

/** A new schedule that can't keep the 31st says the day moves. */
export const DueDayMoved: Story = {
  render: () => renderMonthEndDay({ day: 28, from: 31, kind: "moved" }),
};
