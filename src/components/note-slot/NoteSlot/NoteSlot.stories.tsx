import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";

import { NoteSlot } from "@/components/note-slot/NoteSlot/NoteSlot";
import { GoalFieldWarning } from "@/components/savings-goals/GoalFieldWarning";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";
import { Button } from "@/components/ui/button";

const meta: Meta<typeof NoteSlot> = {
  component: NoteSlot,
  title: "Shared/NoteSlot",
};

export default meta;
type Story = StoryObj<typeof NoteSlot>;

export const Empty: Story = {};

export const WithNote: Story = {
  args: {
    children: (
      <GoalFieldWarning>
        {SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$40.00" })}
      </GoalFieldWarning>
    ),
  },
};

function TogglingNote() {
  const [shown, setShown] = useState(true);
  return (
    <div className="flex max-w-sm flex-col gap-2">
      <Button
        variant="outline"
        onClick={() => {
          setShown((was) => !was);
        }}
      >
        Toggle note
      </Button>
      <NoteSlot>
        {shown && (
          <GoalFieldWarning>
            {SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$40.00" })}
          </GoalFieldWarning>
        )}
      </NoteSlot>
      <Button>Save</Button>
    </div>
  );
}

/** Hiding the note keeps its space: the Save button stays put. */
export const HoldsItsSpace: Story = { render: () => <TogglingNote /> };
