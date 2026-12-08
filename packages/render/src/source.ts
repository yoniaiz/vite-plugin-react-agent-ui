import type { MarkupElement, MarkupNode, MarkupTree } from "@agent-ui/markup";

export type ComponentTable = Record<string, unknown>;

export interface PreparedSource {
  code: string;
  capabilities: Record<string, unknown>;
  missing: { name: string; line: number; column: number }[];
}

const DECLARES_COMPONENT = /^\s*(?:export\s+default\s+)?(?:async\s+)?(?:function\s+[A-Z][\w$]*|(?:const|let|var)\s+[A-Z][\w$]*\s*=)/m;
const CAPITALIZED_PATH = /(?<![\w$.])([A-Z][\w$]*)((?:\.[A-Z][\w$]*)*)/g;
const FRAGMENTS = new Set(["Fragment", "React.Fragment"]);
const MEMBER_PREFIX = "__agentUIMember";

const wrappers = new WeakSet<object>();

export const FRAGMENT_OPEN = "<>";

export function isComponentWrapper(type: unknown) {
  return typeof type === "function" && wrappers.has(type);
}

export function declaresComponent(source: string) {
  return DECLARES_COMPONENT.test(source);
}

export function checkedText(source: string) {
  return declaresComponent(source) ? source : `${FRAGMENT_OPEN}${source}\n</>`;
}

export function wrapperFor(component: unknown, name: string, create: (type: never, props: object) => unknown) {
  const Wrapped = (props: object) => create(component as never, props);
  Object.defineProperty(Wrapped, "name", { value: name });
  (Wrapped as { displayName?: string }).displayName = name;
  wrappers.add(Wrapped);
  return Wrapped;
}

function elementsOf(nodes: MarkupNode[], into: MarkupElement[]) {
  for (const node of nodes) {
    if (node.kind === "element") {
      into.push(node);
      for (const attribute of node.attributes) {
        if (attribute.kind === "attribute" && attribute.value.kind === "expression") elementsOf(attribute.value.elements, into);
      }
      elementsOf(node.children, into);
    } else if (node.kind === "expression") {
      elementsOf(node.elements, into);
    }
  }
}

export function treeElements(tree: MarkupTree): MarkupElement[] {
  const all: MarkupElement[] = [];
  elementsOf(tree.roots, all);
  return all;
}

export function prepareSource(
  source: string,
  tree: MarkupTree,
  table: ComponentTable,
  create: (type: never, props: object) => unknown,
): PreparedSource {
  const locals = new Set(tree.locals);
  const capabilities: Record<string, unknown> = {};
  const assignments: string[] = [];
  const missing: PreparedSource["missing"] = [];
  const members = new Map<string, string>();

  for (const element of treeElements(tree)) {
    if (element.intrinsic || element.name === null || FRAGMENTS.has(element.name)) continue;
    const root = element.name.split(".")[0];
    if (locals.has(root) || root in table) continue;
    if (!missing.some((item) => item.name === root)) missing.push({ name: root, line: element.loc.line, column: element.loc.column });
  }

  for (const match of source.matchAll(CAPITALIZED_PATH)) {
    const root = match[1];
    if (locals.has(root) || !(root in table) || FRAGMENTS.has(root)) continue;
    capabilities[root] ??= wrapperFor(table[root], root, create);
    const segments = match[2] ? match[2].slice(1).split(".") : [];
    let real = table[root] as Record<string, unknown> | undefined;
    let path = root;
    for (const segment of segments) {
      real = real?.[segment] as Record<string, unknown> | undefined;
      if (real === undefined || real === null) break;
      path = `${path}.${segment}`;
      if (members.has(path)) continue;
      const alias = `${MEMBER_PREFIX}${members.size}`;
      members.set(path, alias);
      capabilities[alias] = wrapperFor(real, path, create);
      assignments.push(`${path} = ${alias};`);
    }
  }

  const body = declaresComponent(source) ? source : `function AssistantView() { return (${checkedText(source)}); }`;
  const code = assignments.length > 0 ? `${body}\n${assignments.join(" ")}` : body;
  return { code, capabilities, missing };
}
