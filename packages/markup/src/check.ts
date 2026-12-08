import type { PropInfo, PropValue, Related, VocabularyComponent } from "@agent-ui/code-reader";
import { isDOMAttribute, reactAttributeFor } from "./html.ts";
import { nearest, words } from "./nearest.ts";
import type {
  CheckResult,
  CheckVocabulary,
  LiteralValue,
  MarkupAttribute,
  MarkupElement,
  MarkupMessage,
  MarkupTree,
} from "./types.ts";

interface VocabularyIndex {
  byName: Map<string, VocabularyComponent[]>;
  names: string[];
  members: Map<string, string[]>;
  sharedGroups: Set<string>;
}

type Attribute = Extract<MarkupAttribute, { kind: "attribute" }>;

const FRAGMENTS = new Set(["Fragment", "React.Fragment"]);
const ALWAYS_ALLOWED = new Set(["key", "ref"]);
const POLYMORPHIC = new Set(["component", "renderRoot"]);
const MIN_USES_FOR_NESTING = 3;
const SHARED_GROUP_MIN = 3;
const LISTED_PROPS = 10;
const LISTED_RELATED = 3;

export function checkMarkup(tree: MarkupTree, vocabulary: CheckVocabulary): CheckResult {
  const checker = new Checker(indexVocabulary(vocabulary), new Set(tree.locals));
  for (const root of tree.roots) checker.element(root, null);

  const errors = checker.messages.filter((message) => message.severity === "error");
  const warnings = checker.messages.filter((message) => message.severity === "warning");
  return errors.length > 0 ? { ok: false, errors, warnings } : { ok: true, warnings };
}

export function formatMessages(messages: MarkupMessage[]): string {
  return messages.map((m) => `${m.line}:${m.column} ${m.severity} ${m.kind}: ${m.message}`).join("\n");
}

class Checker {
  readonly messages: MarkupMessage[] = [];
  private readonly index: VocabularyIndex;
  private readonly locals: Set<string>;

  constructor(index: VocabularyIndex, locals: Set<string>) {
    this.index = index;
    this.locals = locals;
  }

  element(element: MarkupElement, parent: string | null): void {
    const name = element.name;
    const fragment = name === null || FRAGMENTS.has(name);
    const local = name !== null && !element.intrinsic && this.locals.has(name.split(".")[0]);
    const entries = fragment || local || element.intrinsic ? undefined : this.index.byName.get(name);

    if (name !== null && !fragment && !local) {
      if (element.intrinsic) this.intrinsic(element, name);
      else if (entries) this.props(element, name, entries);
      else if (!this.index.names.includes(name)) this.unknownComponent(element, name);
      if (parent !== null) this.nesting(element, name, entries?.[0], parent);
    }

    for (const attribute of element.attributes) {
      if (attribute.kind === "attribute" && attribute.value.kind === "expression") {
        for (const inner of attribute.value.elements) this.element(inner, null);
      }
    }

    const childParent = fragment ? parent : local || (!element.intrinsic && !entries) ? null : name;
    for (const child of element.children) {
      if (child.kind === "element") this.element(child, childParent);
      if (child.kind === "expression") for (const inner of child.elements) this.element(inner, childParent);
    }
  }

  private unknownComponent(element: MarkupElement, name: string): void {
    const dot = name.lastIndexOf(".");
    const root = dot > 0 ? name.slice(0, dot) : undefined;
    const members = root ? this.index.members.get(root) : undefined;

    if (root && members) {
      const byPart = new Map(members.map((member) => [member.slice(member.lastIndexOf(".") + 1), member]));
      const close = nearest(name.slice(dot + 1), byPart.keys()).map((part) => byPart.get(part) ?? part);
      this.error(element, "unknown-component", name, undefined, [
        `Unknown component <${name}>: ${root} has no member ${name.slice(dot + 1)}.`,
        close.length > 0 ? `Nearest: ${close.join(", ")}.` : "",
        `${root}'s members: ${members.join(", ")}.`,
        `see_design({ name: "${root}" }) shows how the app nests them.`,
      ]);
      return;
    }

    const close = nearest(name, this.index.names);
    this.error(element, "unknown-component", name, undefined, [
      `Unknown component <${name}>.`,
      close.length > 0 ? `Nearest in this app: ${close.join(", ")}.` : "No component in this app has a similar name.",
      `Look one up with see_design({ text: "${words(name).join(" ")}" }).`,
    ]);
  }

  private props(element: MarkupElement, name: string, entries: VocabularyComponent[]): void {
    let first: MarkupMessage[] | undefined;
    for (const component of entries) {
      const messages = this.propsOf(element, name, component);
      if (messages.length === 0) return;
      first ??= messages;
    }
    this.messages.push(...(first ?? []));
  }

  private propsOf(element: MarkupElement, name: string, component: VocabularyComponent): MarkupMessage[] {
    const messages: MarkupMessage[] = [];
    const attributes = element.attributes.filter((a): a is Attribute => a.kind === "attribute");
    const polymorphic = attributes.some((a) => POLYMORPHIC.has(a.name));
    const used = new Set(component.usage.props.map((p) => p.name));

    for (const attribute of attributes) {
      if (ALWAYS_ALLOWED.has(attribute.name)) continue;
      const prop = component.props.find((p) => p.name === attribute.name);

      if (!prop) {
        const accepted = used.has(attribute.name) || polymorphic || (component.htmlProps > 0 && isDOMAttribute(attribute.name));
        if (!accepted) messages.push(this.unknownProp(attribute, name, component, used));
        continue;
      }

      if (attribute.value.kind === "literal" && !valueAllowed(prop, attribute.value.value)) {
        const value = attribute.value.value as PropValue;
        messages.push(
          message("error", "value-not-allowed", attribute.value.loc, name, prop.name, [
            `<${name} ${attributeText(prop.name, value)}>: ${valueText(value)} is not allowed for ${prop.name}.`,
            `Allowed values: ${(prop.values ?? []).map(valueText).join(", ")}.`,
          ]),
        );
      }
    }

    if (element.attributes.some((a) => a.kind === "spread")) return messages;

    for (const prop of component.props) {
      if (!prop.required || ALWAYS_ALLOWED.has(prop.name)) continue;
      const given = attributes.some((a) => a.name === prop.name) || (prop.name === "children" && element.children.length > 0);
      if (given) continue;

      const example = component.usage.props.find((p) => p.name === prop.name)?.values.find((v) => !v.value.includes("…"));
      messages.push(
        message("error", "missing-prop", element.loc, name, prop.name, [
          `<${name}> is missing the required prop ${prop.name}: ${prop.type}.`,
          prop.name === "children"
            ? `Put content between <${name}> and </${name}>.`
            : example
              ? `The app writes it as ${prop.name}=${example.value}.`
              : "",
        ]),
      );
    }

    return messages;
  }

  private unknownProp(attribute: Attribute, name: string, component: VocabularyComponent, used: Set<string>): MarkupMessage {
    const known = [...component.props.map((p) => p.name), ...used];
    const alias = reactAttributeFor(attribute.name);
    const aliasValid = alias !== undefined && (known.includes(alias) || (component.htmlProps > 0 && isDOMAttribute(alias)));
    const close = [...new Set([...(aliasValid ? [alias] : []), ...nearest(attribute.name, known)])].slice(0, LISTED_RELATED);
    const own = component.props
      .filter((p) => !ALWAYS_ALLOWED.has(p.name) && !p.name.startsWith("__") && !(p.from && this.index.sharedGroups.has(p.from)))
      .map((p) => p.name);
    const more = own.length - LISTED_PROPS;

    return message("error", "unknown-prop", attribute.loc, name, attribute.name, [
      `<${name}> has no prop "${attribute.name}".`,
      close.length > 0
        ? `Nearest: ${close.join(", ")}.`
        : `Its props: ${own.slice(0, LISTED_PROPS).join(", ")}${more > 0 ? ` and ${more} more` : ""}.`,
      `see_design({ name: "${component.name}" }) lists all.`,
    ]);
  }

  private intrinsic(element: MarkupElement, name: string): void {
    for (const attribute of element.attributes) {
      if (attribute.kind !== "attribute") continue;

      if (attribute.name === "style" && attribute.value.kind === "literal" && typeof attribute.value.value === "string") {
        this.messages.push(
          message("error", "html-attribute", attribute.loc, name, "style", [
            `<${name} style="…">: style takes an object, as in style={{ marginTop: 8 }}.`,
          ]),
        );
        continue;
      }

      const react = reactAttributeFor(attribute.name);
      if (react) {
        this.messages.push(
          message("error", "html-attribute", attribute.loc, name, attribute.name, [`<${name}> takes ${react}, not ${attribute.name}.`]),
        );
        continue;
      }

      if (/^on[a-z]+$/.test(attribute.name)) {
        this.messages.push(
          message("error", "html-attribute", attribute.loc, name, attribute.name, [
            `<${name}> has no prop "${attribute.name}": React event props are camelCase, as in onClick.`,
          ]),
        );
      }
    }
  }

  private nesting(element: MarkupElement, name: string, child: VocabularyComponent | undefined, parent: string): void {
    const parentEntry = this.index.byName.get(parent)?.[0];
    if (parentEntry?.usage.children.some((r) => r.name === name)) return;
    if (child?.usage.parents.some((r) => r.name === parent)) return;

    const childClear = child?.family !== undefined && child.count >= MIN_USES_FOR_NESTING && child.usage.parents.length > 0;
    const familyRoot = parentEntry ? (parentEntry.family ?? parentEntry.name) : "";
    const parentClear =
      parentEntry !== undefined &&
      !name.startsWith(`${familyRoot}.`) &&
      parentEntry.count >= MIN_USES_FOR_NESTING &&
      parentEntry.usage.children.length > 0 &&
      parentEntry.usage.children.every((r) => r.name.startsWith(`${familyRoot}.`));
    if (!childClear && !parentClear) return;

    this.messages.push(
      message("warning", "nesting", element.loc, name, undefined, [
        `<${name}> inside <${parent}> never happens in this app.`,
        child && child.usage.parents.length > 0 ? `${name} sits inside ${relatedText(child.usage.parents)}.` : "",
        parentEntry && parentEntry.usage.children.length > 0 ? `${parent} holds ${relatedText(parentEntry.usage.children)}.` : "",
      ]),
    );
  }

  private error(element: MarkupElement, kind: MarkupMessage["kind"], component: string, prop: string | undefined, parts: string[]): void {
    this.messages.push(message("error", kind, element.loc, component, prop, parts));
  }
}

function indexVocabulary(vocabulary: CheckVocabulary): VocabularyIndex {
  const byName = new Map<string, VocabularyComponent[]>();
  const names = new Set<string>();
  const members = new Map<string, Set<string>>();
  const groupUsers = new Map<string, number>();

  const addMember = (root: string, member: string) => {
    const set = members.get(root) ?? new Set<string>();
    set.add(member);
    members.set(root, set);
  };

  for (const component of vocabulary.components) {
    byName.set(component.name, [...(byName.get(component.name) ?? []), component]);
    names.add(component.name);
    for (const member of component.members ?? []) {
      names.add(member);
      addMember(component.name, member);
    }
    if (component.family) addMember(component.family, component.name);
    for (const from of new Set(component.props.map((p) => p.from).filter((f): f is string => !!f))) {
      groupUsers.set(from, (groupUsers.get(from) ?? 0) + 1);
    }
  }

  return {
    byName,
    names: [...names],
    members: new Map([...members].map(([root, set]) => [root, [...set]])),
    sharedGroups: new Set([...groupUsers].filter(([, users]) => users >= SHARED_GROUP_MIN).map(([from]) => from)),
  };
}

function valueAllowed(prop: PropInfo, value: LiteralValue): boolean {
  if (value === null || !prop.values || prop.values.length === 0 || prop.openValues) return true;
  if (prop.values.includes(value)) return true;
  const kind = typeof value;
  return !prop.values.some((v) => typeof v === kind) && new RegExp(`\\b${kind}\\b`).test(prop.type);
}

function valueText(value: PropValue): string {
  return typeof value === "string" ? JSON.stringify(value) : `{${value}}`;
}

function attributeText(name: string, value: PropValue): string {
  return `${name}=${valueText(value)}`;
}

function relatedText(related: Related[]): string {
  return [...related]
    .sort((a, b) => b.count - a.count)
    .slice(0, LISTED_RELATED)
    .map((r) => `${r.name} (${r.count})`)
    .join(", ");
}

function message(
  severity: MarkupMessage["severity"],
  kind: MarkupMessage["kind"],
  loc: { line: number; column: number },
  component: string,
  prop: string | undefined,
  parts: string[],
): MarkupMessage {
  return {
    severity,
    kind,
    line: loc.line,
    column: loc.column,
    message: parts.filter(Boolean).join(" "),
    component,
    ...(prop === undefined ? {} : { prop }),
  };
}
