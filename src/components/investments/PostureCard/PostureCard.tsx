"use client";

import { useId, useState } from "react";

import { POSTURE_CARD_COPY } from "@/components/investments/copy";
import { tradeHeadline } from "@/components/investments/trade-headline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Posture } from "@/lib/firebase/schema/investments";

export interface PostureCardProps {
  /**
   * A cash shortfall set this month's trade: the note that it comes first
   * shows without expanding (#1229). A posture that would sell more, such as
   * Conservative's gain, still can.
   */
  cashShort?: boolean;
  /** Show every option from the start, rather than only the current posture. */
  defaultExpanded?: boolean;
  /** Why the last choice couldn't be saved. */
  error?: string;
  isSaving?: boolean;
  onPostureChange: (posture: Posture) => void;
  posture: Posture;
  /**
   * What each posture would recommend this month, shown beside its option.
   * Absent while the month has no recommendation.
   */
  tradeByPosture?: Record<Posture, number>;
  /** The month's recorded trades net to something, so none left isn't none needed. */
  tradedThisMonth?: boolean;
}

// One line each, the same collapsed and in the options (#1229).
const POSTURES: Record<Posture, { label: string; summary: string }> = {
  [Posture.Aggressive]: {
    label: POSTURE_CARD_COPY.postureAggressive,
    summary: POSTURE_CARD_COPY.postureAggressiveSummary,
  },
  [Posture.Balanced]: {
    label: POSTURE_CARD_COPY.postureBalanced,
    summary: POSTURE_CARD_COPY.postureBalancedSummary,
  },
  [Posture.Conservative]: {
    label: POSTURE_CARD_COPY.postureConservative,
    summary: POSTURE_CARD_COPY.postureConservativeSummary,
  },
};

// From least to most invested.
const POSTURE_ORDER = [
  Posture.Conservative,
  Posture.Balanced,
  Posture.Aggressive,
];

/**
 * The posture, compact: its name and a one-line summary. Expanding it shows
 * every option with its summary, to choose another. In a month whose trade a
 * cash shortfall set, the note that the shortfall comes first shows either
 * way.
 */
export function PostureCard({
  cashShort = false,
  defaultExpanded = false,
  error,
  isSaving = false,
  onPostureChange,
  posture,
  tradeByPosture,
  tradedThisMonth = false,
}: PostureCardProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const optionsId = useId();
  const current = POSTURES[posture];

  return (
    <Card className="flex flex-col gap-3 p-4">
      <CardHeader className="flex flex-row items-start justify-between gap-4 p-0">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-sm font-semibold">
            {POSTURE_CARD_COPY.title}
          </CardTitle>
          <p className="text-lg font-semibold">{current.label}</p>
          {/* Expanded, the options give it. */}
          <p hidden={isExpanded} className="text-sm text-muted-foreground">
            {current.summary}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-controls={optionsId}
          aria-expanded={isExpanded}
          onClick={() => {
            setIsExpanded(!isExpanded);
          }}
        >
          {isExpanded ? POSTURE_CARD_COPY.done : POSTURE_CARD_COPY.change}
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 p-0">
        <ul id={optionsId} hidden={!isExpanded} className="flex flex-col gap-3">
          {POSTURE_ORDER.map((value) => (
            <li key={value} className="flex flex-col items-start gap-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Button
                  type="button"
                  size="sm"
                  variant={value === posture ? "default" : "outline"}
                  aria-describedby={
                    tradeByPosture === undefined
                      ? `${optionsId}-${value}-description`
                      : `${optionsId}-${value}-trade ${optionsId}-${value}-description`
                  }
                  aria-pressed={value === posture}
                  className="aria-disabled:opacity-50"
                  disabled={isSaving}
                  focusableWhenDisabled
                  onClick={() => {
                    // Saves the posture shown too: an unreadable one shows as
                    // Balanced, so choosing Balanced has to repair it.
                    onPostureChange(value);
                  }}
                >
                  {POSTURES[value].label}
                </Button>
                {tradeByPosture !== undefined && (
                  <span
                    id={`${optionsId}-${value}-trade`}
                    className="text-sm font-medium tabular-nums"
                  >
                    {tradeHeadline(tradeByPosture[value], tradedThisMonth)}
                  </span>
                )}
              </div>
              <p
                id={`${optionsId}-${value}-description`}
                className="text-xs text-muted-foreground"
              >
                {POSTURES[value].summary}
              </p>
            </li>
          ))}
        </ul>
        <p
          hidden={!isExpanded && !cashShort}
          className="text-xs text-muted-foreground"
        >
          {POSTURE_CARD_COPY.cashFirstNote}
        </p>

        {error !== undefined && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
