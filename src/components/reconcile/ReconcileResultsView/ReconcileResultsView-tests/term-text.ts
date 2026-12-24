import { screen } from "@testing-library/react";

/**
 * A row label's visible text, without the screen-reader copy of its
 * `InfoTooltip` hint or a subtracted row's "−" marker.
 */
export function termText(term: Element | null | undefined): string {
  if (!term) return "";
  const copy = term.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll(".sr-only, [data-operator]"))
    hidden.remove();
  return copy.textContent;
}

/** The `InfoTooltip` hint read out with a row label, if it has one. */
export function termHint(term: Element | null | undefined): string {
  return (
    term?.querySelector(".sr-only:not([data-operator])")?.textContent.trim() ??
    ""
  );
}

/** Every row label whose visible text is `label`. */
export function getAllTerms(label: string): HTMLElement[] {
  return screen.getAllByText(
    (_content, element) =>
      element?.tagName === "DT" && termText(element) === label,
  );
}

/** The value beside the first row labelled `label`. */
export function termValue(label: string): string {
  return (
    getAllTerms(label)[0]?.parentElement?.querySelector("dd")?.textContent ?? ""
  );
}

/** A worked-figures group's rows, by its name: each label and its amount. */
export function groupRows(name: string): [string, string][] {
  const group = screen.getByRole("group", { name });
  return Array.from(group.querySelectorAll("dl > div")).map((row) => [
    termText(row.querySelector("dt")),
    row.querySelector("dd")?.textContent ?? "",
  ]);
}
