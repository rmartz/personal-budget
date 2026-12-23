import { alphabeticalMembers } from "./alphabetical-members.ts";
import { buttonLabelWording } from "./button-label-wording.ts";
import { componentCompanions } from "./component-companions.ts";
import { componentFolder } from "./component-folder.ts";
import { componentPropsInterface } from "./component-props-interface.ts";
import { copyFileExports } from "./copy-file-exports.ts";
import { maxTooltipLength } from "./max-tooltip-length.ts";
import { noAdHocDateFormat } from "./no-ad-hoc-date-format.ts";
import { noAssembledCopy } from "./no-assembled-copy.ts";
import { noCapitalizedJsxHelper } from "./no-capitalized-jsx-helper.ts";
import { noImmediateReturn } from "./no-immediate-return.ts";
import { noInlineUiStrings } from "./no-inline-ui-strings.ts";
import { noNullishStringConversion } from "./no-nullish-string-conversion.ts";
import { noRelativeImports } from "./no-relative-imports.ts";
import { noScreamingCaseJsx } from "./no-screaming-case-jsx.ts";
import { noSmallFormText } from "./no-small-form-text.ts";
import { noUndefinedFirebaseField } from "./no-undefined-firebase-field.ts";
import { noUnreportedRead } from "./no-unreported-read.ts";
import { requireRtlCleanup } from "./require-rtl-cleanup.ts";
import { requireUserDataTransaction } from "./require-user-data-transaction.ts";

/** This repository's own ESLint rules, registered as the `local` plugin. */
export const localPlugin = {
  meta: { name: "local" },
  rules: {
    "alphabetical-members": alphabeticalMembers,
    "button-label-wording": buttonLabelWording,
    "component-companions": componentCompanions,
    "component-folder": componentFolder,
    "component-props-interface": componentPropsInterface,
    "copy-file-exports": copyFileExports,
    "max-tooltip-length": maxTooltipLength,
    "no-ad-hoc-date-format": noAdHocDateFormat,
    "no-assembled-copy": noAssembledCopy,
    "no-capitalized-jsx-helper": noCapitalizedJsxHelper,
    "no-immediate-return": noImmediateReturn,
    "no-inline-ui-strings": noInlineUiStrings,
    "no-nullish-string-conversion": noNullishStringConversion,
    "no-relative-imports": noRelativeImports,
    "no-screaming-case-jsx": noScreamingCaseJsx,
    "no-small-form-text": noSmallFormText,
    "no-undefined-firebase-field": noUndefinedFirebaseField,
    "no-unreported-read": noUnreportedRead,
    "require-rtl-cleanup": requireRtlCleanup,
    "require-user-data-transaction": requireUserDataTransaction,
  },
};
