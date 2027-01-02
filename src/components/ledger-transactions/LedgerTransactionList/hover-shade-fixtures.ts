/** The shade `hoverable-row` gives a row under the pointer, read from its rule. */
function hoverShade(rules: Iterable<CSSRule>, inHover = false): string {
  for (const rule of rules) {
    const isHover =
      inHover ||
      (rule instanceof CSSStyleRule &&
        /hoverable-row:hover|&:hover/.test(rule.selectorText));
    const own =
      isHover && "style" in rule
        ? rule.style.getPropertyValue("--row-hover")
        : "";
    const found =
      own !== ""
        ? own
        : "cssRules" in rule
          ? hoverShade(rule.cssRules as CSSRuleList, isHover)
          : "";
    if (found !== "") return found;
  }
  return "";
}

/**
 * That shade on the page, for a story: a test can't hold the pointer over a row,
 * so it sets `--row-hover` to this. Empty when the rule is missing.
 */
export const pageHoverShade = () =>
  hoverShade([...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]));
