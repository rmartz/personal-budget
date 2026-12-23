import { ACCOUNT_REFERENCES_NOTE_COPY as COPY } from "@/components/accounts/AccountReferencesNote/AccountReferencesNote.copy";
import type { AccountReferences } from "@/lib/accounts/account-roles";

export interface AccountReferencesNoteProps {
  /** What the change is: a delete, or a type change that gives up a role. */
  change: "delete" | "tierChange";
  /** Undefined until the expenses and cards load. */
  references: AccountReferences | undefined;
}

/**
 * Lists the expenses and cards an account change sets back to any account of
 * the type, before the user confirms it. Shows nothing when there are none.
 */
export function AccountReferencesNote({
  change,
  references,
}: AccountReferencesNoteProps) {
  const groups = [
    { heading: COPY.expensesHeading, names: references?.expenses ?? [] },
    { heading: COPY.cardsHeading, names: references?.cards ?? [] },
  ].filter(({ names }) => names.length > 0);
  const notLoaded =
    change === "delete" ? COPY.deleteNotLoaded : COPY.tierChangeNotLoaded;
  const intro = change === "delete" ? COPY.deleteIntro : COPY.tierChangeIntro;

  return (
    <div role="note" className="flex flex-col gap-2 text-sm">
      {references === undefined && (
        <p className="text-muted-foreground">{notLoaded}</p>
      )}
      {groups.length > 0 && (
        <>
          <p className="text-muted-foreground">{intro}</p>
          {groups.map(({ heading, names }) => (
            <div key={heading}>
              <p className="font-medium">{heading}</p>
              <ul className="list-disc pl-5">
                {/* Names can repeat, and the list never reorders. */}
                {names.map((name, index) => (
                  <li
                    key={`${String(index)}-${name}`}
                    className="wrap-anywhere"
                  >
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
