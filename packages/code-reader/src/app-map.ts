import ts from "typescript";
import type { ComponentFacts, ElementFact, ProjectContext, StaticEnv, Target, Value } from "./context.ts";
import { intrinsicHeadingLevel, intrinsicKind, isFormName, isHeadingName, nameKind, roleKind } from "./controls.ts";
import { isAppLink, joinPath, matchTarget, paramsOf, resolveRelative, stripSplat } from "./paths.ts";
import { createReactRouterReader, enclosingFunction, readReactAdmin, readTanstackRouter, type RouteNode } from "./routes.ts";
import type {
  AppMap,
  ComponentRef,
  ComponentUse,
  Control,
  ControlKind,
  Form,
  Heading,
  OutgoingLink,
  RouterKind,
  Screen,
  ScreenUnseen,
  TextItem,
  TranslatedLabel,
  UnreadRoute,
} from "./types.ts";

interface Frame {
  facts: ComponentFacts;
  props: Map<string, Arg>;
  consumed: Set<string>;
  env: StaticEnv;
}

type Arg = { value: Value; frame: Frame } | { children: Value[]; frame: Frame };

interface Scope {
  title?: string;
  parent?: Scope;
  boundary: boolean;
  screenRoot?: boolean;
}

interface PairScope {
  labels: { text: string }[];
  controls: Control[];
}

interface WalkState {
  depth: number;
  form?: number;
  insideControl: boolean;
  insideLabel?: boolean;
  options?: string[];
  labelText?: string;
  pair?: PairScope;
  scope: Scope;
  stack: ts.Node[];
}

interface Label {
  text?: string;
  translation?: TranslatedLabel;
  expression?: string;
}

interface Builder {
  screen: Screen;
  components: Map<string, { name: string; file?: string; module?: string; count: number }>;
  textKeys: Set<string>;
  labelFor: Map<string, string>;
  controlIds: Map<Control, string>;
  walkedFacts: Set<ComponentFacts>;
  nestedRoutes: ts.JsxElement[];
  controlCount: number;
  headingCount: number;
}

export const MAP_NOTE =
  "Read from source code, so it is approximate. Labels from translations, props or data, and unresolved components, are listed under unseen. Check the screen on arrival.";

const LABEL_ATTRS: [string, TextItem["from"]][] = [
  ["aria-label", "aria-label"],
  ["label", "label"],
  ["title", "title"],
  ["placeholder", "placeholder"],
  ["alt", "alt"],
];

const WRAPPERS = new Set(["Suspense", "StrictMode", "ErrorBoundary", "React.Suspense", "React.StrictMode"]);
const LINK_TAG = /(^|[a-z.])(Nav)?Link$|^Navigate$|^Redirect$/;
const SKIP_TEXT_TAGS = new Set(["svg", "path", "style", "script"]);
const MAX_LIST_ITEMS = 50;
const OPTION_ATTRS = ["data", "options", "items"];
const CHOICE_KINDS = new Set<ControlKind>(["select", "combobox", "radio"]);
const BOUNDARY_INTRINSICS = new Set(["section", "article", "fieldset", "form", "dialog", "aside"]);
const BOUNDARY_COMPONENTS = new Set(["Card", "Paper", "Fieldset", "Modal", "Dialog", "Drawer", "Accordion.Item", "Tabs.Panel", "Dialog.Content"]);
const PAIR_WRAPPER = /(Item|Field|FormControl|Wrapper)$/;
const LABEL_COMPONENT = /Label$/;
const CANDIDATE_METHODS = new Set(["filter"]);

function newFrame(facts: ComponentFacts, props: Map<string, Arg> = new Map()): Frame {
  return { facts, props, consumed: new Set(), env: new Map() };
}

function isBoundary(el: ElementFact): boolean {
  if (el.target.kind === "project") return true;
  if (el.target.kind === "intrinsic") return BOUNDARY_INTRINSICS.has(el.tag);

  return BOUNDARY_COMPONENTS.has(el.tag);
}

function sectionOf(scope: Scope): string | undefined {
  const titles: string[] = [];
  for (let current: Scope | undefined = scope; current; current = current.parent) {
    if (current.title && titles[titles.length - 1] !== current.title) titles.push(current.title);
  }

  return titles.length ? titles.reverse().join(" > ") : undefined;
}

function setTitle(scope: Scope, title: string, level: number | undefined) {
  let current: Scope | undefined = scope;
  while (current) {
    current.title = title;
    if (current.screenRoot || (current.boundary && level !== 1)) return;
    current = current.parent;
  }
}

function optionText(item: unknown): string | undefined {
  if (typeof item === "string" || typeof item === "number") return String(item);
  if (!item || typeof item !== "object") return undefined;

  const record = item as Record<string, unknown>;
  for (const key of ["label", "name", "title", "value"]) {
    if (typeof record[key] === "string") return record[key] as string;
  }

  return undefined;
}

function emptyScreen(node: RouteNode, id: string, path: string): Screen {
  return {
    id,
    path,
    params: paramsOf(path, node.router),
    router: node.router,
    loc: node.loc,
    components: [],
    headings: [],
    texts: [],
    controls: [],
    forms: [],
    links: [],
    reach: { path, links: [] },
    unseen: { translated: [], dynamic: [], unresolved: [], depthLimit: [], listLimit: [] },
  };
}

function refOf(ctx: ProjectContext, target: Target): ComponentRef | undefined {
  if (target.kind === "project") return { name: target.name, file: target.file, loc: ctx.loc(target.decl.node) };
  if (target.kind === "package") return { name: target.name, ...(target.module ? { module: target.module } : {}) };
  if (target.kind === "unresolved") return { name: target.name };

  return undefined;
}

function mergeComponents(into: ComponentUse[], from: ComponentUse[]) {
  for (const use of from) {
    const same = into.find((c) => c.name === use.name && c.module === use.module && c.file === use.file);
    if (same) same.count += use.count;
    else into.push({ ...use });
  }
  into.sort((a, c) => c.count - a.count || a.name.localeCompare(c.name));
}

function mergeTwins(screens: Screen[]) {
  const kept = new Map<string, Screen>();
  for (let i = 0; i < screens.length; i++) {
    const s = screens[i]!;
    if (s.layout) continue;
    const twin = kept.get(s.path);
    if (!twin) {
      kept.set(s.path, s);
      continue;
    }

    mergeComponents(twin.components, s.components);
    twin.headings.push(...s.headings);
    twin.texts.push(...s.texts);
    twin.controls.push(...s.controls);
    twin.forms.push(...s.forms);
    twin.links.push(...s.links);
    twin.reach.links.push(...s.reach.links);
    for (const key of Object.keys(twin.unseen) as (keyof ScreenUnseen)[]) {
      (twin.unseen[key] as unknown[]).push(...s.unseen[key]);
    }
    if (twin.lazy && !s.lazy) delete twin.lazy;
    screens.splice(i--, 1);
  }
}

export function buildAppMap(ctx: ProjectContext, maxDepth: number): Omit<AppMap, "stats"> {
  const unread: UnreadRoute[] = [];
  const reactRouter = createReactRouterReader(ctx, unread);
  const rr = reactRouter.read();
  const tanstack = readTanstackRouter(ctx, unread);
  const admin = readReactAdmin(ctx, unread, reactRouter.fromJsxChildren);
  const screens: Screen[] = [];
  const usedIds = new Set<string>();
  const claimed = new Set<ts.JsxElement>();
  const routers = new Set<RouterKind>();

  function uniqueId(base: string): string {
    let id = base;
    for (let n = 2; usedIds.has(id); n++) id = `${base}#${n}`;
    usedIds.add(id);

    return id;
  }

  function resolveArg(name: string, frame: Frame): Arg | undefined {
    frame.consumed.add(name);

    return frame.props.get(name);
  }

  function staticText(value: Extract<Value, { kind: "data" }>, frame: Frame): string | undefined {
    const known = ctx.staticValue(value.node, frame.env);

    return typeof known === "string" || typeof known === "number" ? String(known) : undefined;
  }

  function listSource(expr: ts.Expression): ts.Expression {
    let current = expr;
    while (ts.isParenthesizedExpression(current)) current = current.expression;
    while (ts.isCallExpression(current) && ts.isPropertyAccessExpression(current.expression) && CANDIDATE_METHODS.has(current.expression.name.text)) {
      current = current.expression.expression;
      while (ts.isParenthesizedExpression(current)) current = current.expression;
    }

    return current;
  }

  function listItems(b: Builder | undefined, value: Extract<Value, { kind: "map" }>, frame: Frame): Frame[] | undefined {
    const items = ctx.staticValue(listSource(value.source), frame.env);
    if (!Array.isArray(items)) return undefined;

    if (b && items.length > MAX_LIST_ITEMS) {
      b.screen.unseen.listLimit.push({ expression: value.source.getText(), items: items.length, read: MAX_LIST_ITEMS, loc: value.loc });
    }

    return items.slice(0, MAX_LIST_ITEMS).map((item, i) => ({ ...frame, env: ctx.bindParams(value.params, [item, i], frame.env) }));
  }

  function labelOfValue(value: Value | undefined, frame: Frame, depth = 0): Label {
    if (!value || depth > 12) return {};

    switch (value.kind) {
      case "text":
        return { text: value.text };
      case "translation":
        return { translation: { key: value.key, fallback: value.fallback, fn: value.fn, loc: value.loc } };
      case "data": {
        const text = staticText(value, frame);

        return text !== undefined ? { text } : { expression: value.expression };
      }
      case "map": {
        const frames = listItems(undefined, value, frame) ?? [frame];

        return mergeLabels(frames.map((f) => labelOfValue({ kind: "elements", indexes: value.indexes }, f, depth + 1)));
      }
      case "prop": {
        const arg = resolveArg(value.name, frame);
        if (!arg) return {};

        return "children" in arg ? labelOfValues(arg.children, arg.frame, depth + 1) : labelOfValue(arg.value, arg.frame, depth + 1);
      }
      case "either": {
        const parts = value.options.map((o) => labelOfValue(o, frame, depth + 1));
        const texts = parts.map((p) => p.text).filter(Boolean);

        return {
          text: texts.length ? texts.join(" | ") : undefined,
          translation: parts.find((p) => p.translation)?.translation,
          expression: parts.find((p) => p.expression)?.expression,
        };
      }
      case "elements": {
        const parts = value.indexes.map((i) => {
          const el = frame.facts.elements[i]!;
          if (SKIP_TEXT_TAGS.has(el.tag)) return {};
          const aria = el.attrs.get("aria-label");
          if (aria && el.target.kind === "intrinsic") return labelOfValue(aria, frame, depth + 1);

          return labelOfValues(el.children, frame, depth + 1);
        });

        return mergeLabels(parts);
      }
      default:
        return {};
    }
  }

  function mergeLabels(parts: Label[]): Label {
    const hasText = parts.some((p) => p.text);
    const pieces = parts.map((p) => p.text ?? (p.expression ? `{${p.expression}}` : undefined)).filter(Boolean);

    return {
      text: hasText ? pieces.join(" ") : undefined,
      translation: parts.find((p) => p.translation)?.translation,
      expression: parts.find((p) => p.expression)?.expression,
    };
  }

  function labelOfValues(values: Value[], frame: Frame, depth = 0): Label {
    return mergeLabels(values.map((v) => labelOfValue(v, frame, depth)));
  }

  function attrOf(el: ElementFact, frame: Frame, name: string): { value: Value; frame: Frame } | undefined {
    const own = el.attrs.get(name);
    if (own) return { value: own, frame };
    if (!el.spreadsProps) return undefined;

    const arg = resolveArg(name, frame);
    if (!arg || "children" in arg) return undefined;

    return arg;
  }

  function attrText(el: ElementFact, frame: Frame, name: string): string | undefined {
    const found = attrOf(el, frame, name);

    return found ? labelOfValue(found.value, found.frame).text : undefined;
  }

  function attrLiteral(el: ElementFact, frame: Frame, name: string): boolean | number | null | undefined {
    const found = attrOf(el, frame, name);

    return found?.value.kind === "literal" ? found.value.value : undefined;
  }

  function controlLabel(el: ElementFact, frame: Frame, state: WalkState, kind: ControlKind): Label {
    const ordered: Label[] = [];

    for (const name of ["aria-label", "label"]) {
      const found = attrOf(el, frame, name);
      if (found) ordered.push(labelOfValue(found.value, found.frame));
    }

    if (!CHOICE_KINDS.has(kind)) ordered.push(labelOfValues(el.children, frame));
    if (!CHOICE_KINDS.has(kind) && !el.children.length && el.spreadsProps) {
      const arg = frame.props.get("children");
      if (arg && "children" in arg) ordered.push(labelOfValues(arg.children, arg.frame));
    }

    for (const name of ["title", "placeholder", "alt"]) {
      const found = attrOf(el, frame, name);
      if (found) ordered.push(labelOfValue(found.value, found.frame));
    }

    if (state.labelText) ordered.push({ text: state.labelText });

    const withText = ordered.find((l) => l.text);
    if (withText) return withText;

    const withTranslation = ordered.find((l) => l.translation);
    if (withTranslation) return withTranslation;

    return ordered.find((l) => l.expression) ?? {};
  }

  function linkTarget(value: Value, frame: Frame, depth = 0): string | undefined {
    if (depth > 8) return undefined;
    if (value.kind === "text") return value.text;
    if (value.kind === "data") {
      const known = staticText(value, frame);
      if (known !== undefined) return known;
      if (value.expression.startsWith("`")) return value.expression.slice(1, -1);
    }
    if (value.kind === "prop") {
      const arg = resolveArg(value.name, frame);
      if (arg && !("children" in arg)) return linkTarget(arg.value, arg.frame, depth + 1);
    }
    if (value.kind === "either") {
      for (const option of value.options) {
        const found = linkTarget(option, frame, depth + 1);
        if (found) return found;
      }
    }

    return undefined;
  }

  function addLink(b: Builder, to: string | undefined, text: string | undefined, via: OutgoingLink["via"], loc: OutgoingLink["loc"]) {
    if (!to || !isAppLink(to)) return;

    const resolved = b.screen.router !== "tanstack-router" ? resolveRelative(b.screen.path, to) : to;
    b.screen.links.push({ to: resolved, ...(text ? { text } : {}), via, loc });
  }

  function addText(b: Builder, text: string, from: TextItem["from"], loc: TextItem["loc"], state: WalkState) {
    const section = sectionOf(state.scope);
    const key = `${from}|${text}|${section}|${loc.file}:${loc.line}:${loc.column}`;
    if (b.textKeys.has(key)) return;

    b.textKeys.add(key);
    b.screen.texts.push({ text, from, ...(section ? { section } : {}), loc });
  }

  function staticOptions(el: ElementFact, frame: Frame): string[] | undefined {
    for (const name of OPTION_ATTRS) {
      const found = attrOf(el, frame, name);
      if (!found) continue;

      const value = found.value.kind === "data" ? ctx.staticValue(found.value.node, found.frame.env) : undefined;
      if (!Array.isArray(value)) continue;

      return value.slice(0, MAX_LIST_ITEMS).map(optionText).filter((v): v is string => !!v);
    }

    return undefined;
  }

  function recordComponent(b: Builder, el: ElementFact) {
    const t = el.target;
    if (t.kind === "intrinsic" || t.kind === "fragment") return;

    const file = t.kind === "project" ? t.file : undefined;
    const module = t.kind === "package" ? t.module : undefined;
    const key = `${t.name}|${file ?? ""}|${module ?? ""}`;
    const existing = b.components.get(key);

    if (existing) existing.count++;
    else b.components.set(key, { name: t.name, ...(file ? { file } : {}), ...(module ? { module } : {}), count: 1 });
  }

  function addControl(b: Builder, el: ElementFact, frame: Frame, state: WalkState, kind: ControlKind): Control {
    const label = controlLabel(el, frame, state, kind);
    const name = attrText(el, frame, "name");
    const type = el.tag === "input" ? attrText(el, frame, "type") : undefined;
    const options = CHOICE_KINDS.has(kind) ? staticOptions(el, frame) ?? [] : undefined;
    const section = sectionOf(state.scope);
    const control: Control = {
      kind,
      element: el.tag,
      ...(label.text ? { label: label.text } : {}),
      ...(!label.text && label.translation ? { translation: label.translation } : {}),
      ...(!label.text && !label.translation && label.expression ? { labelExpression: label.expression } : {}),
      ...(name ? { name } : {}),
      ...(type ? { inputType: type } : {}),
      ...(options ? { options } : {}),
      ...(section ? { section } : {}),
      ...(state.form !== undefined ? { form: state.form } : {}),
      loc: el.loc,
    };

    const id = attrText(el, frame, "id");
    if (id) b.controlIds.set(control, id);

    b.screen.controls.push(control);
    if (state.pair && !control.label && !control.translation) state.pair.controls.push(control);
    if (state.form !== undefined) b.screen.forms[state.form]!.controlCount++;
    b.controlCount++;

    return control;
  }

  function addHeading(b: Builder, el: ElementFact, frame: Frame, level: number | undefined, state: WalkState) {
    const label = labelOfValues(el.children, frame);
    const title = label.text ?? label.translation?.fallback ?? label.translation?.key;
    if (title) setTitle(state.scope, title, level);
    const heading: Heading = {
      ...(label.text ? { text: label.text } : {}),
      ...(level ? { level } : {}),
      ...(!label.text && label.translation ? { translation: label.translation } : {}),
      loc: el.loc,
    };

    if (heading.text || heading.translation) b.screen.headings.push(heading);
    b.headingCount++;
  }

  function headingLevel(el: ElementFact, frame: Frame): number | undefined | false {
    const intrinsic = el.target.kind === "intrinsic";
    if (intrinsic) {
      const level = intrinsicHeadingLevel(el.tag);
      if (level) return level;
      if (el.tag === "legend") return undefined;
      if (attrText(el, frame, "role") === "heading") {
        const aria = attrLiteral(el, frame, "aria-level");

        return typeof aria === "number" ? aria : undefined;
      }

      return false;
    }

    const variant = attrText(el, frame, "variant") ?? attrText(el, frame, "as");
    const variantLevel = variant ? intrinsicHeadingLevel(variant) : undefined;
    if (variantLevel) return variantLevel;

    if (!isHeadingName(el.tag)) return false;

    const order = attrLiteral(el, frame, "order") ?? attrLiteral(el, frame, "level");

    return typeof order === "number" ? order : undefined;
  }

  function guessKind(el: ElementFact, frame: Frame): ControlKind | undefined {
    const role = roleKind(attrText(el, frame, "role"));
    if (role) return role;

    if (el.target.kind === "intrinsic") {
      const kind = intrinsicKind(el.tag, attrText(el, frame, "type"), !!attrOf(el, frame, "href"));

      return kind ?? undefined;
    }

    const byName = nameKind(el.tag);
    if (byName) return byName;
    if (attrText(el, frame, "type") === "submit") return "button";

    if (attrOf(el, frame, "label")) {
      if (attrOf(el, frame, "checked") || attrOf(el, frame, "defaultChecked")) return "checkbox";
      if (["value", "defaultValue", "onChange"].some((name) => attrOf(el, frame, name))) return "textbox";
    }

    return undefined;
  }

  function walkValue(b: Builder, value: Value, frame: Frame, state: WalkState) {
    switch (value.kind) {
      case "text":
        addText(b, value.text, "text", value.loc, state);
        return;
      case "translation":
        b.screen.unseen.translated.push({ key: value.key, fallback: value.fallback, fn: value.fn, loc: value.loc });
        return;
      case "data": {
        const text = staticText(value, frame);
        if (text !== undefined) addText(b, text, "text", value.loc, state);
        else b.screen.unseen.dynamic.push({ expression: value.expression, source: value.source, loc: value.loc });
        return;
      }
      case "map": {
        const frames = listItems(b, value, frame);
        for (const itemFrame of frames ?? [frame]) {
          for (const index of value.indexes) walkElement(b, index, itemFrame, state);
        }
        return;
      }
      case "prop": {
        const arg = resolveArg(value.name, frame);
        if (!arg) return;
        if ("children" in arg) for (const child of arg.children) walkValue(b, child, arg.frame, state);
        else walkValue(b, arg.value, arg.frame, state);
        return;
      }
      case "either":
        for (const option of value.options) walkValue(b, option, frame, state);
        return;
      case "elements":
        for (const index of value.indexes) walkElement(b, index, frame, state);
        return;
      default:
        return;
    }
  }

  function walkFacts(b: Builder, facts: ComponentFacts, frame: Frame, state: WalkState, screenRoots = false) {
    if (!b.walkedFacts.has(facts)) {
      b.walkedFacts.add(facts);
      for (const nav of facts.navigations) addLink(b, linkTarget(nav.to, frame), undefined, "navigate", nav.loc);
    }

    for (const root of facts.roots) {
      const scope = screenRoots ? { parent: state.scope, boundary: true, screenRoot: true } : state.scope;
      walkElement(b, root, frame, { ...state, scope });
    }
  }

  function recurse(b: Builder, el: ElementFact, frame: Frame, state: WalkState): Set<string> | undefined {
    if (el.target.kind !== "project") return undefined;

    const decl = el.target.decl;
    if (state.stack.includes(decl.node)) return new Set(el.attrs.keys()).add("children");

    if (state.depth >= maxDepth) {
      b.screen.unseen.depthLimit.push({ component: el.target.name, depth: state.depth, loc: el.loc });
      return undefined;
    }

    const props = new Map<string, Arg>();
    if (el.spreadsProps) for (const [k, v] of frame.props) props.set(k, v);
    for (const [name, value] of el.attrs) props.set(name, { value, frame });
    if (el.children.length) props.set("children", { children: el.children, frame });

    const inner = newFrame(ctx.facts(decl.node, decl.fn), props);
    walkFacts(b, inner.facts, inner, { ...state, depth: state.depth + 1, stack: [...state.stack, decl.node] });

    if (el.children.length && !inner.consumed.has("children")) {
      for (const child of el.children) walkValue(b, child, frame, state);
    }

    return inner.consumed;
  }

  function walkElement(b: Builder, index: number, frame: Frame, state: WalkState) {
    const el = frame.facts.elements[index]!;
    const t = el.target;

    if (el.tag === "Routes" && t.kind !== "project" && ts.isJsxElement(el.node)) {
      b.nestedRoutes.push(el.node);
      return;
    }

    recordComponent(b, el);
    if (t.kind === "unresolved") b.screen.unseen.unresolved.push({ name: t.name, reason: t.reason, loc: el.loc });
    const controlsAtStart = b.controlCount;

    const leaf = t.kind !== "project";

    for (const [name, from] of leaf ? LABEL_ATTRS : []) {
      const found = attrOf(el, frame, name);
      if (!found) continue;

      const label = labelOfValue(found.value, found.frame);
      if (label.text) addText(b, label.text, from, found.value.kind === "text" ? found.value.loc : el.loc, state);
      else if (label.translation) b.screen.unseen.translated.push(label.translation);
    }

    let next: WalkState = { ...state, scope: { parent: state.scope, boundary: isBoundary(el) } };

    const isForm = (t.kind === "intrinsic" && el.tag === "form") || (t.kind !== "intrinsic" && t.kind !== "project" && isFormName(el.tag));
    if (isForm) {
      const label = attrText(el, frame, "aria-label") ?? (t.kind === "intrinsic" ? attrText(el, frame, "name") : undefined);
      const form: Form = { ...(label ? { label } : {}), controlCount: 0, loc: el.loc };
      b.screen.forms.push(form);
      next = { ...next, form: b.screen.forms.length - 1 };
    }

    if (t.kind === "intrinsic" && el.tag === "label") {
      const text = labelOfValues(el.children, frame).text;
      const htmlFor = attrText(el, frame, "htmlFor");
      if (text && htmlFor) b.labelFor.set(htmlFor, text);
      if (text) next = { ...next, labelText: text };
    }

    let pairLabel: { text: string } | undefined;
    const component = t.kind !== "intrinsic" && t.kind !== "fragment";
    if (!state.insideLabel && !state.insideControl && ((t.kind === "intrinsic" && el.tag === "label") || (component && LABEL_COMPONENT.test(el.tag)))) {
      next = { ...next, insideLabel: true };
      const text = labelOfValues(el.children, frame).text;
      if (text && state.pair && attrText(el, frame, "htmlFor") === undefined) {
        pairLabel = { text };
        state.pair.labels.push(pairLabel);
      }
    }

    const isLinkElement =
      (t.kind === "intrinsic" && el.tag === "a") || (t.kind !== "intrinsic" && (LINK_TAG.test(el.tag) || el.attrs.has("to")));
    if (isLinkElement) {
      const to = attrOf(el, frame, "to") ?? attrOf(el, frame, "href");
      if (to) addLink(b, linkTarget(to.value, to.frame), labelOfValues(el.children, frame).text, "link", el.loc);
    }

    const kind = leaf ? guessKind(el, frame) : roleKind(attrText(el, frame, "role"));
    const level = leaf ? headingLevel(el, frame) : false;

    if (kind === "option" && state.insideControl && state.options) {
      const text = controlLabel(el, frame, state, kind).text;
      if (text) state.options.push(text);
    }

    if (kind && !state.insideControl) {
      const control = addControl(b, el, frame, state, kind);
      next = { ...next, insideControl: true, options: control.options };
    }
    if (level !== false) addHeading(b, el, frame, level, state);

    let pair: PairScope | undefined;
    if (!kind && !state.insideControl && component && PAIR_WRAPPER.test(el.tag)) {
      pair = { labels: [], controls: [] };
      const own = attrText(el, frame, "label");
      if (own) pair.labels.push({ text: own });
      next = { ...next, pair };
    }

    const settle = () => {
      if (pairLabel && b.controlCount > controlsAtStart) state.pair!.labels.splice(state.pair!.labels.indexOf(pairLabel), 1);
      if (pair) settlePair(pair, state.pair);
    };

    const elementAttrs = [...el.attrs].filter(([name, value]) => value.kind === "elements" && name !== "children");

    if (leaf) {
      for (const [, value] of elementAttrs) walkValue(b, value, frame, next);
      for (const child of el.children) walkValue(b, child, frame, next);
      settle();
      return;
    }

    const controlsBefore = b.controlCount;
    const headingsBefore = b.headingCount;
    const consumed = recurse(b, el, frame, next);

    if (!consumed) for (const child of el.children) walkValue(b, child, frame, next);
    for (const [name, value] of elementAttrs) if (!consumed?.has(name)) walkValue(b, value, frame, next);

    if (b.controlCount === controlsBefore && !kind && !state.insideControl) {
      const byName = nameKind(el.tag);
      if (byName) addControl(b, el, frame, state, byName);
    }

    if (b.headingCount === headingsBefore && isHeadingName(el.tag)) addHeading(b, el, frame, undefined, state);
    settle();
  }

  function settlePair(pair: PairScope, parent: PairScope | undefined) {
    if (pair.labels.length === 1 && pair.controls.length === 1) {
      const control = pair.controls[0]!;
      control.label = pair.labels[0]!.text;
      delete control.labelExpression;
      return;
    }

    if (!parent) return;
    parent.labels.push(...pair.labels);
    parent.controls.push(...pair.controls);
  }

  function screenComponent(node: RouteNode): { ref?: ComponentRef; lazy?: boolean } {
    const content = node.content;
    if (!content) return {};

    if (content.kind === "component") {
      return { ref: refOf(ctx, content.target), lazy: content.target.kind === "project" && content.target.decl.lazy };
    }

    const facts = ctx.facts(content.scope, content.fn);
    const queue = [...facts.roots];
    while (queue.length) {
      const el = facts.elements[queue.shift()!]!;
      if (el.target.kind === "fragment" || WRAPPERS.has(el.tag)) {
        for (const child of el.children) if (child.kind === "elements") queue.push(...child.indexes);
        continue;
      }
      if (el.target.kind === "intrinsic") continue;

      return { ref: refOf(ctx, el.target), lazy: el.target.kind === "project" && el.target.decl.lazy };
    }

    return {};
  }

  function finish(b: Builder) {
    for (const [control, id] of b.controlIds) {
      const text = b.labelFor.get(id);
      if (text && !control.label) {
        control.label = text;
        delete control.translation;
        delete control.labelExpression;
      }
    }

    for (const control of b.screen.controls) if (control.options?.length === 0) delete control.options;

    b.screen.components = [...b.components.values()].sort((a, c) => c.count - a.count || a.name.localeCompare(c.name));
  }

  function addRoute(node: RouteNode, parentPath: string, parentId: string | undefined) {
    routers.add(node.router);

    const path = node.fullPath ?? (node.index ? joinPath(parentPath, undefined) : joinPath(parentPath, node.segment));
    const hasChildren = node.children.length > 0;
    const sharesPath = node.children.some((c) => c.index || c.pathless || c.fullPath === path);
    const name = screenComponent(node);
    const id = uniqueId(node.pathless || (hasChildren && sharesPath) ? `${path}#${name.ref?.name ?? "layout"}` : path);

    const screen = emptyScreen(node, id, path);
    if (parentId) screen.parent = parentId;
    if (node.index) screen.index = true;
    if (hasChildren) screen.layout = true;
    if (node.lazy || name.lazy) screen.lazy = true;
    if (name.ref) screen.component = name.ref;

    const b: Builder = {
      screen,
      components: new Map(),
      textKeys: new Set(),
      labelFor: new Map(),
      controlIds: new Map(),
      walkedFacts: new Set(),
      nestedRoutes: [],
      controlCount: 0,
      headingCount: 0,
    };

    const state: WalkState = { depth: 0, insideControl: false, scope: { boundary: true }, stack: [] };
    const content = node.content;

    if (content?.kind === "element") {
      const facts = ctx.facts(content.scope, content.fn);
      walkFacts(b, facts, newFrame(facts), state, true);
    } else if (content?.kind === "component") {
      const target = content.target;
      if (target.kind === "project") {
        const facts = ctx.facts(target.decl.node, target.decl.fn);
        walkFacts(b, facts, newFrame(facts), { ...state, depth: 1, stack: [target.decl.node] }, true);
      } else if (target.kind === "unresolved") {
        screen.unseen.unresolved.push({ name: target.name, reason: target.reason, loc: node.loc });
      }
    }

    finish(b);
    screens.push(screen);

    for (const child of node.children) addRoute(child, path, id);

    for (const routes of b.nestedRoutes) {
      if (claimed.has(routes)) continue;
      claimed.add(routes);
      screen.layout = true;
      for (const child of reactRouter.fromJsxChildren(routes)) addRoute(child, stripSplat(path), id);
    }
  }

  for (const root of rr.roots) addRoute(root, "/", undefined);
  for (const root of tanstack) addRoute(root, "/", undefined);
  for (const root of admin.roots) addRoute(root, "/", undefined);

  const referenced = new Set<ts.Node>();
  for (const routes of rr.routesElements) {
    const stackNodes = reactRouter.fromJsxChildren(routes);
    while (stackNodes.length) {
      const node = stackNodes.pop()!;
      stackNodes.push(...node.children);
      if (node.content?.kind === "component" && node.content.target.kind === "project") referenced.add(node.content.target.decl.node);
      if (node.content?.kind === "element") {
        const facts = ctx.facts(node.content.scope, node.content.fn);
        for (const el of facts.elements) if (el.target.kind === "project") referenced.add(el.target.decl.node);
      }
    }
  }

  const outer = rr.routesElements.filter((r) => {
    const fn = enclosingFunction(r);

    return !fn || !referenced.has(fn);
  });

  for (const routes of [...outer, ...rr.routesElements]) {
    if (claimed.has(routes)) continue;
    claimed.add(routes);
    for (const child of reactRouter.fromJsxChildren(routes)) addRoute(child, "/", undefined);
  }

  mergeTwins(screens);

  for (const s of screens) {
    for (const link of s.links) {
      const target = matchTarget(screens, link.to);
      if (!target) continue;

      link.target = target.id;
      target.reach.links.push({ from: s.id, ...(link.text ? { text: link.text } : {}), via: link.via, loc: link.loc });
    }
  }

  screens.sort((a, c) => a.path.localeCompare(c.path) || a.id.localeCompare(c.id));

  const sum = (pick: (s: Screen) => number) => screens.reduce((n, s) => n + pick(s), 0);

  return {
    version: 1,
    note: MAP_NOTE,
    routers: [...routers].sort(),
    ...(rr.hash || admin.hash ? { hash: true } : {}),
    screens,
    unseen: {
      routes: unread,
      translated: sum((s) => s.unseen.translated.length),
      dynamic: sum((s) => s.unseen.dynamic.length),
      unresolved: sum((s) => s.unseen.unresolved.length),
      depthLimit: sum((s) => s.unseen.depthLimit.length),
      listLimit: sum((s) => s.unseen.listLimit.length),
    },
  };
}
