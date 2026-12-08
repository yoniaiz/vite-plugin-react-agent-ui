export interface TokenInput {
  name: string;
  value: string;
  uses?: number;
}

export interface FrameTokens {
  accent: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  radius: string;
  font: string;
  zIndex: number;
  from: Partial<Record<"accent" | "muted" | "border" | "radius" | "zIndex", string>>;
}

interface Candidate {
  name: string;
  value: string;
}

const ROOT_SELECTOR = /(^|[\s,])(:root|html|body|:host)\b/;
const ACCENT = /(primary|brand|accent)/;
const ACCENT_EXCLUDED = /(soft|light|lighter|hover|contrast|text|bg|background|outline|subtle|shade|tint|alpha|-\d+$)/;
const ACCENT_STRONG = /(primary|brand|accent)(-color)?(-filled|-main|-500|-600)?$/;
const MUTED = /(dimmed|muted|secondary-text|text-secondary|subtle-text)/;
const BORDER = /border/;
const BORDER_EXCLUDED = /(width|radius|style)/;
const RADIUS = /radius/;
const RADIUS_PREFERRED = /radius(-(default|md|base|medium))?$/;
const LAYER = /z-?index.*(popover|dropdown|tooltip|popper)|(popover|dropdown|tooltip|popper).*z-?index/;
const FALLBACK_Z = 1000;
const MAX_RULES = 20_000;

function collectRuleNames(rules: CSSRuleList, names: Set<string>, budget: { left: number }) {
  for (const rule of Array.from(rules)) {
    if (budget.left-- <= 0) return;
    if (rule instanceof CSSStyleRule) {
      if (ROOT_SELECTOR.test(rule.selectorText)) {
        for (const property of Array.from(rule.style)) {
          if (property.startsWith("--")) names.add(property);
        }
      }
      if (rule.cssRules?.length) collectRuleNames(rule.cssRules, names, budget);
    } else if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) {
      collectRuleNames((rule as CSSGroupingRule).cssRules, names, budget);
    }
  }
}

export function runtimeTokenNames(doc: Document): string[] {
  const names = new Set<string>();
  const budget = { left: MAX_RULES };
  const sheets = [...Array.from(doc.styleSheets), ...((doc as Document & { adoptedStyleSheets?: CSSStyleSheet[] }).adoptedStyleSheets ?? [])];
  for (const sheet of sheets) {
    try {
      collectRuleNames(sheet.cssRules, names, budget);
    } catch {
      continue;
    }
  }
  return [...names];
}

function isColor(value: string) {
  return value !== "" && typeof CSS !== "undefined" && CSS.supports("color", value);
}

function isOpaque(color: string) {
  return color !== "" && color !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(color);
}

function pick(candidates: Candidate[], match: RegExp, exclude: RegExp | null, prefer: RegExp | null, valid: (value: string) => boolean) {
  const usable = candidates.filter((c) => match.test(c.name) && !(exclude && exclude.test(c.name)) && valid(c.value));
  return (prefer && usable.find((c) => prefer.test(c.name))) || usable[0];
}

export function readFrameTokens(doc: Document, given: TokenInput[] = []): FrameTokens {
  const view = doc.defaultView;
  const rootStyle = view ? view.getComputedStyle(doc.documentElement) : null;
  const bodyStyle = view && doc.body ? view.getComputedStyle(doc.body) : null;
  const resolve = (name: string, fallback = "") => rootStyle?.getPropertyValue(name).trim() || fallback;

  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  const add = (name: string, fallback = "") => {
    const key = name.toLowerCase();
    if (seen.has(key) || !name.startsWith("--")) return;
    seen.add(key);
    candidates.push({ name: key, value: resolve(name, fallback) });
  };
  [...given].sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0)).forEach((token) => add(token.name, token.value.includes("var(") ? "" : token.value));
  runtimeTokenNames(doc).forEach((name) => add(name));

  const text = bodyStyle?.color || "CanvasText";
  const bodyBackground = bodyStyle?.backgroundColor ?? "";
  const rootBackground = rootStyle?.backgroundColor ?? "";
  const surface = isOpaque(bodyBackground) ? bodyBackground : isOpaque(rootBackground) ? rootBackground : "Canvas";

  const accent = pick(candidates, ACCENT, ACCENT_EXCLUDED, ACCENT_STRONG, isColor);
  const muted = pick(candidates, MUTED, null, null, isColor);
  const border = pick(candidates, BORDER, BORDER_EXCLUDED, null, isColor);
  const radius = pick(candidates, RADIUS, null, RADIUS_PREFERRED, (value) => value !== "" && CSS.supports("border-radius", value));
  const layers = candidates.filter((c) => LAYER.test(c.name) && /^\d+$/.test(c.value)).map((c) => ({ ...c, z: Number(c.value) }));
  const lowestLayer = layers.sort((a, b) => a.z - b.z)[0];

  return {
    accent: accent?.value ?? "LinkText",
    surface,
    text,
    muted: muted?.value ?? `color-mix(in srgb, ${text} 62%, transparent)`,
    border: border?.value ?? `color-mix(in srgb, ${text} 14%, transparent)`,
    radius: radius?.value ?? "8px",
    font: bodyStyle?.fontFamily || "system-ui, sans-serif",
    zIndex: lowestLayer ? Math.max(1, lowestLayer.z - 1) : FALLBACK_Z,
    from: {
      accent: accent?.name,
      muted: muted?.name,
      border: border?.name,
      radius: radius?.name,
      zIndex: lowestLayer?.name,
    },
  };
}
