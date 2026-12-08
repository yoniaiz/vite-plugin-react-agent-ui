import { collapse, hasWords, quote, words } from "./text"

const INTERACTIVE = "button, a[href], input, select, textarea, [role=button], [role=link], [role=menuitem], [role=checkbox], [role=switch], [role=tab], [role=option]"

const bySheet = new WeakMap<CSSStyleSheet, { size: number; selectors: string[] }>()

function rulesOf(list: CSSRuleList, out: string[]) {
  for (const rule of list) {
    if (rule instanceof CSSStyleRule) {
      if (!rule.selectorText.includes(":hover")) continue
      const { display, visibility } = rule.style
      if (!(display && display !== "none") && visibility !== "visible") continue
      for (const selector of rule.selectorText.split(",")) {
        if (selector.includes(":hover")) out.push(selector.replace(/:hover\b/g, "").trim())
      }
    } else if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) {
      rulesOf(rule.cssRules, out)
    }
  }
}

function hoverSelectors() {
  const all: string[] = []
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      continue
    }
    let known = bySheet.get(sheet)
    if (!known || known.size !== rules.length) {
      const selectors: string[] = []
      rulesOf(rules, selectors)
      known = { size: rules.length, selectors }
      bySheet.set(sheet, known)
    }
    all.push(...known.selectors)
  }
  return all
}

function matchesAny(el: Element, selectors: string[]) {
  return selectors.some((selector) => {
    try {
      return selector !== "" && el.matches(selector)
    } catch {
      return false
    }
  })
}

function hiddenUntilHover(el: Element, selectors = hoverSelectors()) {
  if (!selectors.length || el.checkVisibility({ visibilityProperty: true }) || el.closest("[aria-hidden=true], [data-agent-hidden]")) return false
  for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
    const style = getComputedStyle(at)
    if (style.display === "none" || style.visibility === "hidden") {
      if (matchesAny(at, selectors)) return true
      if (style.display === "none") return false
    }
  }
  return false
}

function hoverOnlyControls(root: Element = document.body): HTMLElement[] {
  const selectors = hoverSelectors()
  if (!selectors.length) return []
  return [...root.querySelectorAll<HTMLElement>(INTERACTIVE)].filter((el) => !el.closest("[data-agent-ui]") && hiddenUntilHover(el, selectors))
}

function plainName(el: Element) {
  return collapse(el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "")
}

function hoverOnlyNote(spot: Element, spotName: string, name: string[]) {
  const hidden = hoverOnlyControls(spot).filter((el) => hasWords(words(plainName(el)), name))
  if (!hidden.length) return null
  return `${quote(plainName(hidden[0]))} in ${quote(spotName)} shows only while a mouse is over it (a CSS :hover rule), which no script can do, so it can't be reached; the app's readiness report lists it`
}

export { hoverOnlyControls, hoverOnlyNote, plainName }
