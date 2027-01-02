import Link from "next/link";

/** A run of text, linked when it has an `href`. */
export interface TextSegment {
  href?: string;
  text: string;
}

/**
 * A whole sentence or paragraph. One with links in it is a list of segments
 * kept together in its copy file, so a translation can reorder them.
 */
export type LinkedTextValue = string | readonly TextSegment[];

export interface LinkedTextProps {
  /** For links beside a form, where leaving the page would lose what was typed. */
  openInNewTab?: boolean;
  text: LinkedTextValue;
}

/** Text that may have links inside it. */
export function LinkedText({ openInNewTab = false, text }: LinkedTextProps) {
  const segments: readonly TextSegment[] =
    typeof text === "string" ? [{ text }] : text;
  return (
    <>
      {segments.map((segment, index) =>
        segment.href === undefined ? (
          segment.text
        ) : (
          <Link
            key={index}
            href={segment.href}
            prefetch={false}
            target={openInNewTab ? "_blank" : undefined}
            className="font-medium text-foreground underline underline-offset-4"
          >
            {segment.text}
          </Link>
        ),
      )}
    </>
  );
}
