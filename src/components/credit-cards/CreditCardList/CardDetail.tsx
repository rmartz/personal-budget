"use client";

import { Fragment } from "react";

import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import type { CardRowFigure } from "@/components/credit-cards/CreditCardList/card-row-figures";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";

export interface CardDetailProps {
  figures: CardRowFigure[];
  /** Which account pays the statement, and by when; absent until known. */
  payment?: string;
}

/**
 * The lines under a card's name: its latest balances, then how its statement
 * is paid. A figure from an earlier month carries a note saying which; only
 * a stale one (two or more months old) is faded, as on an account's row.
 */
export function CardDetail({ figures, payment }: CardDetailProps) {
  return (
    <>
      {figures.length > 0 && (
        <span className="text-xs text-muted-foreground">
          {figures.map(({ note, text }, index) => (
            <Fragment key={text}>
              {index > 0 && ACCOUNTS_PAGE_COPY.detailSeparator}
              {note === undefined ? (
                text
              ) : (
                <InfoTooltip
                  label={note.text}
                  className={
                    note.freshness === "stale" ? "opacity-60" : undefined
                  }
                >
                  {text}
                </InfoTooltip>
              )}
            </Fragment>
          ))}
        </span>
      )}
      {payment !== undefined && (
        <span className="text-xs text-muted-foreground">{payment}</span>
      )}
    </>
  );
}
