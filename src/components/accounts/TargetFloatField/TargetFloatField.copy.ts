export const TARGET_FLOAT_FIELD_COPY = {
  explanation:
    "The amount you always want to keep in this account, on top of the money for your bills and ledgers. It's a cushion against overdrafts, minimum-balance fees and surprise costs. Leave it blank if you don't want one.",
  hint: "Optional. The amount you always want to keep in this account, on top of the money for your bills and ledgers.",
  invalidError: "Reserve must be a number, 0 or more.",
  label: "Reserve",
  placeholder: "e.g. 2000",
} as const;
