import { ACCOUNT_REFERENCES_NOTE_COPY as COPY } from "@/components/accounts/AccountReferencesNote/AccountReferencesNote.copy";
import type { AccountReferences } from "@/lib/accounts/account-roles";

export interface AccountReferencesNoteProps {
  /** Undefined until the Bills and cards load. */
  references: AccountReferences | undefined;
}

/**
 * Lists the Bills and cards an account's delete or type change moves to
 * another account, before the user confirms it. Shows nothing when there are
 * none.
 */
export function AccountReferencesNote({
  references,
}: AccountReferencesNoteProps) {
  const paidGroups = [
    { heading: COPY.billsHeading, names: references?.bills ?? [] },
    { heading: COPY.cardsHeading, names: references?.cards ?? [] },
  ].filter(({ names }) => names.length > 0);
  const reserveCards = references?.reserveCards ?? [];

  return (
    <div role="note" className="flex flex-col gap-2 text-sm">
      {references === undefined && (
        <p className="text-muted-foreground">{COPY.notLoaded}</p>
      )}
      {paidGroups.length > 0 && (
        <>
          <p className="text-muted-foreground">{COPY.payingIntro}</p>
          {paidGroups.map(({ heading, names }) => (
            <div key={heading}>
              <p className="font-medium">{heading}</p>
              <NameList names={names} />
            </div>
          ))}
        </>
      )}
      {reserveCards.length > 0 && (
        <>
          <p className="text-muted-foreground">{COPY.reserveIntro}</p>
          <NameList names={reserveCards} />
        </>
      )}
    </div>
  );
}

interface NameListProps {
  names: string[];
}

function NameList({ names }: NameListProps) {
  return (
    <ul className="list-disc pl-5">
      {/* Names can repeat, and the list never reorders. */}
      {names.map((name, index) => (
        <li key={`${String(index)}-${name}`} className="wrap-anywhere">
          {name}
        </li>
      ))}
    </ul>
  );
}
