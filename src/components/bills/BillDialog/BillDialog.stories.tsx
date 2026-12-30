import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { BILL_DIALOG_COPY, BillDialog } from "@/components/bills/BillDialog";
import { BillScheduleFields } from "@/components/bills/BillDialog/BillScheduleFields";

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

export const New: Story = {};

/** The tab for a Bill that costs the same every time. */
export const NewSameEveryTime: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole("tab", { name: BILL_DIALOG_COPY.fixedLabel }),
    );
    await expect(body.getByText(BILL_DIALOG_COPY.fixedHint)).toBeDefined();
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
      body.getByLabelText(BILL_DIALOG_COPY.estimatedAmountLabel),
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
    projectedFrom: () => 40,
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
    projectedFrom: () => 90,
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
    projectedFrom: () => 0,
  },
};

/**
 * A Bill due on the 31st whose next payment is on February 28th: a note says
 * so. Shown on its own, since the dialog works out the date from today.
 */
export const NextDueOnShorterMonthsEnd: Story = {
  render: () => (
    <BillScheduleFields
      idPrefix="bill"
      repeat="month"
      isEdit
      firstDue="2027-02-28"
      monthEndDay={{ day: 31, kind: "kept" }}
      secondDay=""
      firstDueError={undefined}
      secondDayError={undefined}
      onRepeatChange={fn()}
      onFirstDueChange={fn()}
      onSecondDayChange={fn()}
    />
  ),
};
