import { noAssembledCopy } from "./no-assembled-copy.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = "react.tsx";
const assembled = [{ messageId: "assembled" as const }];

ruleTester.run("no-assembled-copy", noAssembledCopy, {
  valid: [
    { code: "const a = COPY.editLabel({ name });", filename },
    // Spacing around one copy value adds nothing to translate.
    { code: "const a = ` ${COPY.separator} `;", filename },
    // Template literals without copy are no-inline-ui-strings' concern.
    { code: "const a = `${count} · ${total}`;", filename },
    { code: "const a = count + 1;", filename },
    { code: "const a = copy.title + suffix;", filename },
  ],
  invalid: [
    {
      code: "const a = `${COPY.editButton} ${name}`;",
      filename,
      errors: assembled,
    },
    {
      code: "const a = `${COPY.deleteLabel}: ${tx.description}`;",
      filename,
      errors: assembled,
    },
    {
      code: "const a = `${GOAL_COPY.total(amount)} left`;",
      filename,
      errors: assembled,
    },
    {
      code: "const a = COPY.prefix + name;",
      filename,
      errors: assembled,
    },
    {
      code: "const a = name + LIST_COPY.labels.suffix;",
      filename,
      errors: assembled,
    },
  ],
});
