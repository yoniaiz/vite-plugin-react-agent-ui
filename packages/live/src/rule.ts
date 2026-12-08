import type { Choice, ComponentFacts, PropFact } from "./types.ts";

export const FEW_FILES = 2;

const PLAIN_TYPE =
  /^(string|number|boolean|bigint|null|undefined|void|true|false|-?\d+(\.\d+)?|"[^"]*"|'[^']*'|`[^`]*`|(React\.)?ReactNode|(React\.)?ReactElement(<.*>)?|JSX\.Element|(React\.)?CSSProperties)$/;

function splitUnion(type: string) {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < type.length; i++) {
    const ch = type[i];
    if (ch === "<" || ch === "(" || ch === "{" || ch === "[") depth++;
    else if (ch === ">" || ch === ")" || ch === "}" || ch === "]") depth--;
    else if (ch === "|" && depth === 0) {
      parts.push(type.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(type.slice(start).trim());
  return parts.filter(Boolean);
}

export function propKind(prop: PropFact): "callback" | "data" | "plain" | "children" {
  if (prop.name === "children" || prop.name === "key" || prop.name === "ref") return "children";
  if (prop.callback) return "callback";
  if (prop.values && prop.values.length > 0) return "plain";
  return splitUnion(prop.type).every((part) => PLAIN_TYPE.test(part)) ? "plain" : "data";
}

export function choose(facts: ComponentFacts): Choice {
  if (facts.screen) return { instrument: true, reason: "route screen" };
  if (facts.callsAppHooks.length > 0) {
    return { instrument: true, reason: `calls the app's data hooks: ${facts.callsAppHooks.join(", ")}` };
  }
  if (facts.callsPackageHooks?.length) {
    return { instrument: true, reason: `calls data hooks from packages: ${facts.callsPackageHooks.join(", ")}` };
  }
  if (facts.readsModuleData?.length) {
    return { instrument: true, reason: `reads module-level data: ${facts.readsModuleData.join(", ")}` };
  }
  if (!facts.props) return { instrument: false, reason: "no known use as a tag and no data hooks" };

  const data = facts.props.filter((prop) => propKind(prop) === "data").map((prop) => prop.name);
  if (data.length > 0) return { instrument: true, reason: `takes data props: ${data.join(", ")}` };

  const callbacks = facts.props.filter((prop) => propKind(prop) === "callback").map((prop) => prop.name);
  const files = facts.files ?? 0;
  if (callbacks.length > 0 && files <= FEW_FILES) {
    return { instrument: true, reason: `takes callbacks (${callbacks.join(", ")}) and is used in ${files} file(s)` };
  }
  if (callbacks.length > 0) {
    return { instrument: false, reason: `primitive: only plain props and callbacks, used in ${files} files` };
  }
  return { instrument: false, reason: "presentational: only plain props, children or elements" };
}
