// `no-restricted-syntax` selectors that statically enforce prose conventions
// from the AGENTS.md files. ESLint does not merge this rule's array across config
// objects — the last matching config wins — so the test-file block in conventions.ts must
// re-include these general selectors alongside its test-only additions.

// An amount is formatted only in src/lib/formatters.ts (#1256): `Intl` writes
// a negative amount with a hyphen, which that module's functions turn into a
// true minus sign (U+2212). It keeps its formatters private; these stop one
// being made anywhere else, however `Intl.NumberFormat` or `toLocaleString` is
// reached (a date's `toLocaleString` goes through `@/lib/dates` anyway).
const currencyFormatMessage =
  'Format an amount with `formatCurrency`, `formatSignedCurrency`, `formatAmountDigits` or `formatWholeCurrency` (an approximate cost or funds) from "@/lib/formatters", which write a true minus sign, and add any other number format there. Format a date through "@/lib/dates".';
const currencyFormatSyntax = [
  {
    selector:
      ":matches(MemberExpression[property.name=/^(NumberFormat|toLocaleString)$/], ObjectPattern > Property[key.name=/^(NumberFormat|toLocaleString)$/])",
    message: currencyFormatMessage,
  },
];

export const noRestrictedSyntax = [
  {
    // "No function-style imports": any inline TypeScript import type in type
    // position — both the qualified `import("…").Type` form and the bare
    // `import("…")` form. (Dynamic `await import("…")` for a value is
    // untouched — it is not a TSImportType node.)
    selector: "TSImportType",
    message:
      'No inline import types. Use a module-level `import type { … } from "…"` statement.',
  },
  {
    // "No IIFEs": a function/arrow expression invoked in place.
    selector:
      "CallExpression[callee.type='FunctionExpression'], CallExpression[callee.type='ArrowFunctionExpression']",
    message:
      "No IIFEs. Extract a named helper, or compute the value with a plain expression.",
  },
  {
    // "Never use a bare `title` attribute for information" — on a DOM element
    // it shows late, has no visual cue and never shows on touch. (A `title`
    // prop on a component, such as a dialog's heading, is fine.)
    selector:
      "JSXOpeningElement[name.type='JSXIdentifier'][name.name=/^[a-z]/] > JSXAttribute[name.name='title']",
    message:
      "No bare `title` attribute for information. Use `InfoTooltip` (src/components/info-tooltip/).",
  },
  {
    // "A warning icon is itself the cue": a hazard icon inside InfoTooltip
    // shows beside its info icon, two cues for one tooltip.
    selector:
      "JSXElement[openingElement.name.name='InfoTooltip'] JSXOpeningElement[name.name=/^(TriangleAlert|AlertTriangle|CircleAlert|OctagonAlert)$/]",
    message:
      'No hazard icon inside `InfoTooltip`. Use `variant="warning"`, which shows the warning triangle in place of the info icon.',
  },
  {
    // The page column is set once, in PageContainer, so pages can't drift
    // apart (#955).
    selector:
      "JSXAttribute[name.name='className'] :matches(Literal[value=/\\bmax-w-5xl\\b/], TemplateElement[value.raw=/\\bmax-w-5xl\\b/])",
    message:
      "Wrap the page in `PageContainer` (src/components/app-shell/PageContainer/) instead of setting the page width here.",
  },
  {
    // A number input shows a typo as blank, has no thousands separators and
    // lets a stored 0 sit in front of what is typed (#1092, #1106). An amount
    // goes through `CurrencyInput`.
    selector:
      "JSXAttribute[name.name='type'][value.type='Literal'][value.value='number']",
    message:
      'No `type="number"` input. Use `CurrencyInput` (src/components/currency-input/) for an amount, or a text input with `inputMode="decimal"` for another number.',
  },
  {
    // An optional field's "(optional)" marker is written in FieldLabel and FieldLegend
    // (#1084), so every optional field reads the same.
    selector:
      ":matches(Literal[value=/\\(optional\\)/i], TemplateElement[value.raw=/\\(optional\\)/i], JSXText[value=/\\(optional\\)/i])",
    message:
      "No hand-written optional marker in parentheses. Use the `optional` prop of `FieldLabel`, or of `FieldLegend` for a group of fields (src/components/field-label/).",
  },
  {
    // A button reads as one on hover: a background highlight, as Edit and
    // Delete have, never an underline (#1212). `Button`'s `link` variant
    // highlights, so a button gets an underline only from its className.
    selector:
      "JSXOpeningElement[name.name=/^(Button|button)$/] > JSXAttribute[name.name='className'] :matches(Literal[value=/hover:underline/], TemplateElement[value.raw=/hover:underline/])",
    message:
      'No underline on hover for a button. Use `variant="link"` or `variant="ghost"`, which highlight the background; an underline is for a link that goes to a page.',
  },
  {
    // A row's shade and hover come from one place (#1455), so what floats over
    // a row can match it. Covers a row itself and what `SwipeReveal` slides.
    selector:
      ":matches(JSXOpeningElement[name.name=/^(tr|li|tbody|Row|SwipeReveal|SwipeRevealRow|WorkedFigureRow)$/], JSXElement[openingElement.name.name='SwipeReveal'] > JSXElement > JSXOpeningElement) > JSXAttribute[name.name='className'] :matches(Literal[value=/hover:bg-/], TemplateElement[value.raw=/hover:bg-/])",
    message:
      "No hover background of a row's own. Use `alternating-row hoverable-row` (src/app/globals.css).",
  },
  {
    // `HIDDEN_ON_TOUCH_SCREENS` shows a control again while it holds keyboard
    // focus. An element around the control never holds it itself, so the
    // class there keeps the focused button hidden (#1323).
    selector:
      "JSXOpeningElement[name.type='JSXIdentifier'][name.name=/^(?!(a|button|input|summary)$)[a-z]/] > JSXAttribute[name.name='className'] Identifier[name='HIDDEN_ON_TOUCH_SCREENS']",
    message:
      "Put `HIDDEN_ON_TOUCH_SCREENS` on each button, not on an element around them: it shows only what holds keyboard focus itself.",
  },
  {
    // One numeral style everywhere (#1256): `body` sets tabular numerals in
    // the normal font (src/app/globals.css), so a figure takes no font or
    // numeral class of its own: any other numeral utility would replace the
    // inherited tabular numerals. Monospace was only ever used for figures, so
    // the class is blocked outright: no rule has to tell a figure from other
    // text. (The `[o]` and `[s]` keep these patterns from matching this string.)
    selector:
      ":matches(Literal[value=/\\bfont-mon[o]\\b|\\b(tabular|proportional|lining|oldstyle|normal)-num[s]\\b|\\b(slashed-zer[o]|(diagonal|stacked)-fraction[s])\\b/], TemplateElement[value.raw=/\\bfont-mon[o]\\b|\\b(tabular|proportional|lining|oldstyle|normal)-num[s]\\b|\\b(slashed-zer[o]|(diagonal|stacked)-fraction[s])\\b/])",
    message:
      "No monospace font or numeral class: `body` already shows every figure in the normal font with tabular numerals (src/app/globals.css).",
  },
  {
    // "Use async/await, not `.then()` chains."
    selector: "CallExpression[callee.property.name='then']",
    message: "Use async/await, not `.then()` chains.",
  },
  ...currencyFormatSyntax,
];

// For src/lib/formatters.ts, the one module that makes number formatters.
export const formattersModuleNoRestrictedSyntax = noRestrictedSyntax.filter(
  (entry) => !currencyFormatSyntax.includes(entry),
);

// Stored-schema superset: Realtime Database never stores null, it removes the
// key. A field that only tolerates null therefore rejects the record its own
// writer saved, and the collection read drops that record.
export const storedSchemaNoRestrictedSyntax = [
  ...noRestrictedSyntax,
  {
    selector: "CallExpression[callee.property.name=/^(null|nullable)$/]",
    message:
      "Realtime Database removes a key written as null, so a stored field can't require one. Use `.nullish()` or `.optional()`.",
  },
];

// Copy-file superset: an empty required field reads the same in every form
// (#1147), so its message comes from one copy function, named by the field's
// label, never written out again.
const requiredFieldMessage =
  'Name an empty required field with `FORM_ERRORS_COPY.requiredField({ field: <its label> })` from "@/lib/form-errors.copy", instead of writing "… is required." again.';
export const copyFileNoRestrictedSyntax = [
  ...noRestrictedSyntax,
  {
    selector: "Literal[value=/\\bis required\\.?$/i]",
    message: requiredFieldMessage,
  },
  {
    selector: "TemplateElement[value.raw=/\\bis required\\.?$/i]",
    message: requiredFieldMessage,
  },
];

// Story-file superset: the general selectors plus "the only default export is
// the required `export default meta`".
export const storyNoRestrictedSyntax = [
  ...noRestrictedSyntax,
  {
    selector: "ExportDefaultDeclaration > :not(Identifier[name='meta'])",
    message: "A story file's only default export is `export default meta`.",
  },
];

const tooltipImportPath = {
  // Hover information goes through InfoTooltip, which owns the no-delay,
  // focus/tap and visible-cue requirements.
  name: "@/components/ui/tooltip",
  message:
    "Show hover information with `InfoTooltip` (src/components/info-tooltip/), not the tooltip primitive.",
};

// The account list is read through `parseAccounts`, which sorts it, so every
// list of accounts shows them in the same order. Blocked from the schema
// barrel too, so it can't be imported around this.
const accountConverterImportPaths = [
  "@/lib/firebase/schema",
  "@/lib/firebase/schema/reconciliation-accounts",
].map((name) => ({
  name,
  importNames: ["firebaseToReconciliationAccount"],
  message:
    "Read the account list with `parseAccounts` (@/lib/accounts/account-order), which sorts it by type, then oldest first.",
}));

export const restrictedImportPathsButRowChevron = [
  tooltipImportPath,
  ...accountConverterImportPaths,
];

// A row that opens something ends in `RowChevron`, so every list's chevron
// looks alike (#1207). The few other chevrons (a disclosure, a month
// picker) are allowed by file in conventions.ts.
const rowChevronImportPath = {
  name: "lucide-react",
  // The icon's aliases too, so it can't be imported around this.
  importNames: ["ChevronRight", "ChevronRightIcon", "LucideChevronRight"],
  message:
    "End a row that opens something with `RowChevron` (src/components/row-chevron/). For another kind of chevron, allow this file in eslint-rules/conventions.ts.",
};

// `no-restricted-imports` likewise does not merge across config objects, so
// the story block repeats the general paths, and each block that lifts one
// restriction (the account converter, the row chevron) repeats every other.
export const restrictedImportPaths = [
  ...restrictedImportPathsButRowChevron,
  rowChevronImportPath,
];

// For the files that read one account record, or define the account order.
export const accountReaderImportPaths = [
  tooltipImportPath,
  rowChevronImportPath,
];

// Test-file superset: the general selectors plus the Vitest test conventions.
export const testNoRestrictedSyntax = [
  ...noRestrictedSyntax,
  {
    // "Use `describe`/`it` from Vitest (not `test`)."
    selector:
      "CallExpression[callee.name='test'], CallExpression[callee.object.name='test']",
    message: "Use `describe`/`it` from Vitest, not `test()`.",
  },
  {
    // "Do not use `.toBeInTheDocument()`."
    selector: "MemberExpression[property.name='toBeInTheDocument']",
    message:
      "Do not use `.toBeInTheDocument()`; use `.toBeDefined()` or check `.textContent`.",
  },
];

// Component-test superset. Loading a component inside a test counts against
// that test's timeout, so it fails on a busy machine.
export const componentTestNoRestrictedSyntax = [
  ...testNoRestrictedSyntax,
  {
    selector: "ImportExpression",
    message:
      "Import the component at the top of the file: loading it inside a test counts against the test's timeout.",
  },
  {
    // "Assert against copy constants": a swipe action's label written out
    // in a spec breaks only the spec when the copy changes.
    selector:
      "CallExpression[callee.name='getSwipeAction'] > Literal.arguments:first-child",
    message:
      "Pass a swipe action's label from its copy (`SWIPE_REVEAL_COPY.editAction`, `.deleteAction`), not written out.",
  },
];

export const fetchApiMessage =
  "Call the API through fetchApi (@/services/api-fetch), which counts the records the server couldn't read.";

/** Properties that client code never uses. */
export const clientRestrictedProperties = [
  { message: fetchApiMessage, object: "window", property: "fetch" },
  { message: fetchApiMessage, object: "globalThis", property: "fetch" },
  {
    message:
      "Safari before 17.4 has no Promise.withResolvers and Next.js doesn't add it: use new Promise.",
    object: "Promise",
    property: "withResolvers",
  },
];
