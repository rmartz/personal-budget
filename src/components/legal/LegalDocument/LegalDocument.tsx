import {
  LinkedText,
  type LinkedTextValue,
} from "@/components/linked-text/LinkedText";

export interface LegalSection {
  heading: string;
  /** A bulleted list after the paragraphs. */
  items?: readonly LinkedTextValue[];
  paragraphs: readonly LinkedTextValue[];
}

export interface LegalDocumentProps {
  lastUpdated: string;
  sections: readonly LegalSection[];
  summary: string;
  title: string;
}

/** A page of plain-language text under headings: the privacy policy or terms. */
export function LegalDocument({
  lastUpdated,
  sections,
  summary,
  title,
}: LegalDocumentProps) {
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{summary}</p>
        <p className="text-sm text-muted-foreground">{lastUpdated}</p>
      </header>
      {sections.map(({ heading, items, paragraphs }) => (
        <section key={heading} className="flex flex-col gap-3 leading-relaxed">
          <h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
          {paragraphs.map((paragraph, index) => (
            <p key={index}>
              <LinkedText text={paragraph} />
            </p>
          ))}
          {items && (
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {items.map((item, index) => (
                <li key={index}>
                  <LinkedText text={item} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}
