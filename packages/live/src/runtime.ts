import type * as ReactModule from "react";
import { addSecretText, emptySecrets, REDACTED, redactedCopy, secretKey, summarize, type Secrets } from "./summary.ts";
import type {
  ComponentMeta,
  DataSummary,
  HookMeta,
  Live,
  LiveAction,
  LiveCallback,
  RegisteredMeta,
  LiveChange,
  LiveOverview,
  MountedComponent,
  OverviewOptions,
} from "./types.ts";

type ReactLike = typeof ReactModule;
type Props = Record<string, unknown>;
type RefCleanup = (() => void) | void;
type RefCallback = (node: unknown) => RefCleanup;
type Listener = (change: LiveChange) => void;

interface HookRecord {
  meta: HookMeta;
  args: unknown[];
  value: unknown;
}

interface Pending {
  props: Props;
  hooks: HookRecord[];
}

interface Frame {
  inst: Instance;
  pending: Pending;
  depth: number;
}

interface Entry {
  id: string;
  inst: Instance;
  name: string;
  from: string;
  value: unknown;
  tokens: string[];
  nameTokens: string[];
}

interface View {
  inst: Instance;
  id: string;
  anchors: Element[];
  hidden: boolean;
  secret: boolean;
  confirm?: string;
}

interface ActionItem {
  action: LiveAction;
  key: string;
  weight: number;
  views: View[];
}

interface Ranked<T> {
  item: T;
  key: string;
  weight: number;
  near: boolean;
  screen: boolean;
  count: number;
  size: number;
  order: number;
}

interface Registered extends RegisteredMeta {
  get(): unknown;
}

type Marks = { hidden: boolean; secret: boolean; confirm?: string };

interface Subscriber {
  words?: string;
  listener: Listener;
}

const HIDDEN = "[data-agent-hidden]";
const SECRET = "[data-agent-secret]";
const CONFIRM = "data-agent-confirm";
const CONFIRM_MAX = 200;
const GUARD_DEPTH = 8;
const FORWARD_REF = Symbol.for("react.forward_ref");
const MEMO = Symbol.for("react.memo");
const SECRET_AUTOCOMPLETE = /\b(current-password|new-password|one-time-code|cc-number|cc-csc|cc-exp|cc-exp-month|cc-exp-year)\b/;
const SKIPPED_PROPS = new Set(["children", "ref", "key"]);
const STOP_WORDS = new Set(["the", "a", "an", "of", "on", "in", "all", "list", "data", "my", "this", "page", "screen", "use"]);
const CONSEQUENTIAL_PROP = /^(on|handle)[A-Z]/;
const SHALLOW_MAX = 20;
const MAX_DATA_ENTRIES = 12;
const OVERVIEW_DATA = 6;
const OVERVIEW_ACTIONS = 12;
const SCREEN_BONUS = 2;
const NAMING_PROPS = ["label", "placeholder", "name", "field", "source", "title"];
const NAMING_MAX = 60;
const CONTENT_DEPTH = 3;
const CONTENT_STRINGS = 200;
const CONTENT_LENGTH = 60;

let React: ReactLike | null = null;
let Context: ReactModule.Context<Instance | null> | null = null;
let current: Frame | null = null;
let nextUid = 0;

const mountedSet = new Set<Instance>();
const registry = new Map<string, Registered>();
const seenConfirm = new Map<string, string>();
const signatures = new Map<string, string>();
const dataMetas = new Map<string, HookMeta>();
let propsRefs: boolean | null = null;
const subscribers = new Set<Subscriber>();
let changes: { mounted: Set<Instance>; unmounted: Map<Instance, string>; changed: Set<Instance> } | null = null;

class Instance {
  uid = ++nextUid;
  meta: ComponentMeta;
  parent: Instance | null = null;
  props: Props = {};
  hooks: HookRecord[] = [];
  roots = new Set<Element>();
  merged: WeakMap<object, RefCallback> | null = null;
  ref: RefCallback;

  constructor(meta: ComponentMeta) {
    this.meta = meta;
    this.ref = (node) => {
      if (isElement(node)) {
        this.roots.add(node);
        if (!propsRefs) return;
        return () => {
          this.roots.delete(node);
        };
      }
      for (const root of this.roots) {
        if (!root.isConnected) this.roots.delete(root);
      }
    };
  }
}

function isElement(node: unknown): node is Element {
  return typeof node === "object" && node !== null && (node as Node).nodeType === 1;
}

export function r(ns: ReactLike & { default?: ReactLike }) {
  if (React) return;
  const react = typeof ns.useRef === "function" ? ns : ns.default!;
  React = react;
  Context = react.createContext<Instance | null>(null);
  propsRefs = Number(String(react.version).split(".")[0]) >= 19;
}

export function s(meta: { name: string; file: string; params: string }) {
  signatures.set(`${meta.file}#${meta.name}`, meta.params);
}

export function x(meta: RegisteredMeta, get: () => unknown) {
  const key = `${meta.kind}:${meta.name}`;
  if (!registry.has(key)) registry.set(key, { ...meta, get });
}

function takesRef(type: unknown, depth = 0): boolean {
  if (typeof type === "string") return true;
  if (depth > 4 || !type) return false;
  if (typeof type === "function") return !!(type as { prototype?: { isReactComponent?: unknown } }).prototype?.isReactComponent;
  if (typeof type !== "object") return false;
  const tagged = type as { $$typeof?: symbol; type?: unknown };
  if (tagged.$$typeof === FORWARD_REF) return true;
  if (tagged.$$typeof === MEMO) return takesRef(tagged.type, depth + 1);
  return false;
}

export function p(type: unknown) {
  const inst = current?.inst;
  if (!inst || !(propsRefs || takesRef(type))) return {};
  return { ref: inst.ref };
}

export function c(meta: ComponentMeta, props: Props | undefined, render: () => unknown) {
  const react = React!;
  const parent = react.useContext(Context!);
  const holder = react.useRef<Instance | null>(null);
  if (!holder.current) holder.current = new Instance(meta);
  const inst = holder.current;
  const pending: Pending = { props: props ?? {}, hooks: [] };

  react.useLayoutEffect(() => {
    mount(inst, parent);
    return () => unmount(inst);
  }, []);
  react.useLayoutEffect(() => {
    commit(inst, pending, parent);
  });

  const previous = current;
  current = { inst, pending, depth: 0 };
  let out: unknown;
  try {
    out = render();
    for (const [name, value] of moduleData(meta)) if (!holdsFunctions(value)) passed(dataMeta(meta.file, meta.line, name, `module ${name} in ${meta.file}`), value);
  } finally {
    current = previous;
  }
  return react.createElement(Context!.Provider, { value: inst }, out as ReactModule.ReactNode);
}

export function h(meta: HookMeta, args: ArrayLike<unknown>, body: () => unknown) {
  const frame = current;
  if (!frame) return body();
  frame.depth++;
  let value: unknown;
  try {
    value = body();
  } finally {
    frame.depth--;
  }
  if (frame.depth === 0) frame.pending.hooks.push({ meta, args: Array.from(args), value });
  return value;
}

function isPlainObject(value: unknown): value is Props {
  if (!value || typeof value !== "object" || Array.isArray(value) || isReactElement(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isRecordList(value: unknown) {
  return Array.isArray(value) && value.length > 0 && value.slice(0, SHALLOW_MAX).every(isPlainObject);
}

function isRecord(value: unknown) {
  return isPlainObject(value) && Object.getOwnPropertyDescriptor(value, "id") !== undefined;
}

function holdsRecords(value: unknown) {
  if (isRecordList(value) || isRecord(value)) return true;
  if (!isPlainObject(value)) return false;
  return Object.values(Object.getOwnPropertyDescriptors(value)).some(({ value: item }) => isRecordList(item) || isRecord(item));
}

function holdsFunctions(value: unknown) {
  const lists = Array.isArray(value) ? [value] : isPlainObject(value) ? [value, ...Object.values(value)] : [];
  return lists.some((list) =>
    (Array.isArray(list) ? list.slice(0, SHALLOW_MAX) : [list]).some((item) => isPlainObject(item) && Object.values(item).some((field) => typeof field === "function" || isReactElement(field))),
  );
}

function moduleData(meta: ComponentMeta): [string, unknown][] {
  try {
    return meta.d?.() ?? [];
  } catch {
    return [];
  }
}

function dataMeta(file: string, line: number, name: string, passedAs: string): HookMeta {
  const key = `${file}#${line}#${name}#${passedAs}`;
  let meta = dataMetas.get(key);
  if (!meta) {
    meta = { kind: "hook", name, file, line, passed: passedAs };
    dataMetas.set(key, meta);
  }
  return meta;
}

function namesOf(meta: HookMeta) {
  return [meta.name, ...(meta.aliases ?? [])];
}

function mergedMeta(a: HookMeta, b: HookMeta): HookMeta {
  const [first, second] = b.passed?.startsWith("module ") && !a.passed?.startsWith("module ") ? [b, a] : [a, b];
  const key = `${first.file}#${first.line}#${namesOf(first).join("+")}#${first.passed}&${namesOf(second).join("+")}#${second.passed}`;
  let meta = dataMetas.get(key);
  if (!meta) {
    meta = { kind: "hook", name: first.name, file: first.file, line: first.line, passed: `${first.passed}, passed as ${second.passed}`, aliases: [...namesOf(first).slice(1), ...namesOf(second)] };
    dataMetas.set(key, meta);
  }
  return meta;
}

function passed(meta: HookMeta, value: unknown) {
  const frame = current;
  if (!frame || frame.depth !== 0 || !holdsRecords(value)) return;
  const hooks = frame.pending.hooks;
  if (hooks.some((record) => record.meta === meta)) return;
  const same = hooks.findIndex((record) => Object.is(record.value, value));
  if (same < 0) {
    hooks.push({ meta, args: [], value });
    return;
  }
  const held = hooks[same];
  if (!held.meta.passed || namesOf(held.meta).includes(meta.name)) return;
  hooks[same] = { ...held, meta: mergedMeta(held.meta, meta) };
}

export function l(meta: { file: string; line: number; tag: string; prop: string; module: string }, value: unknown) {
  passed(dataMeta(meta.file, meta.line, `${meta.tag}.${meta.prop}`, `prop ${meta.prop} of ${meta.tag} from ${meta.module}`), value);
  return value;
}

export function u(meta: HookMeta, value: unknown) {
  const frame = current;
  if (frame && frame.depth === 0 && holdsRecords(value)) frame.pending.hooks.push({ meta, args: [], value });
  return value;
}

export function w<F extends (...args: never[]) => unknown>(meta: ComponentMeta, fn: F): F {
  const wrapped = function (this: unknown, ...args: unknown[]) {
    return c(meta, args[0] as Props, () => (fn as unknown as (...a: unknown[]) => unknown).apply(this, args));
  };
  Object.defineProperty(wrapped, "name", { value: meta.name });
  return wrapped as unknown as F;
}

export function hw<F extends (...args: never[]) => unknown>(meta: HookMeta, fn: F): F {
  const wrapped = function (this: unknown, ...args: unknown[]) {
    return h(meta, args, () => (fn as unknown as (...a: unknown[]) => unknown).apply(this, args));
  };
  Object.defineProperty(wrapped, "name", { value: meta.name });
  return wrapped as unknown as F;
}

export function a(existing?: unknown) {
  const inst = current?.inst;
  if (!inst || typeof existing === "string") return existing;
  if (existing === null || existing === undefined) return inst.ref;
  const key = existing as object;
  inst.merged ??= new WeakMap();
  let merged = inst.merged.get(key);
  if (!merged) {
    merged = mergeRefs(inst.ref, existing);
    inst.merged.set(key, merged);
  }
  return merged;
}

function mergeRefs(own: RefCallback, other: unknown): RefCallback {
  return (node) => {
    const ownCleanup = own(node);
    let otherCleanup: unknown;
    if (typeof other === "function") otherCleanup = other(node);
    else (other as { current: unknown }).current = node;
    if (node === null || !propsRefs) return;
    return () => {
      if (typeof ownCleanup === "function") ownCleanup();
      if (typeof otherCleanup === "function") otherCleanup();
      else if (typeof other === "function") other(null);
      else (other as { current: unknown }).current = null;
    };
  };
}

function track() {
  if (subscribers.size === 0) return null;
  if (!changes) {
    changes = { mounted: new Set(), unmounted: new Map(), changed: new Set() };
    queueMicrotask(flush);
  }
  return changes;
}

function mount(inst: Instance, parent: Instance | null) {
  inst.parent = parent;
  mountedSet.add(inst);
  track()?.mounted.add(inst);
}

function unmount(inst: Instance) {
  const pending = track();
  if (pending && !pending.mounted.delete(inst)) {
    const view = views().find((item) => item.inst === inst);
    if (view && !view.hidden) pending.unmounted.set(inst, view.id);
  }
  pending?.changed.delete(inst);
  mountedSet.delete(inst);
}

function commit(inst: Instance, pending: Pending, parent: Instance | null) {
  inst.parent = parent;
  const same = sameRecords(inst, pending);
  inst.props = pending.props;
  inst.hooks = pending.hooks;
  if (same || !mountedSet.has(inst)) return;
  const tracked = track();
  if (tracked && !tracked.mounted.has(inst)) tracked.changed.add(inst);
}

function shallowSame(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true;
  if (typeof a === "function" && typeof b === "function") return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length || ka.length > SHALLOW_MAX) return false;
  return ka.every((k) => {
    const va = (a as Props)[k];
    const vb = (b as Props)[k];
    return Object.is(va, vb) || (typeof va === "function" && typeof vb === "function");
  });
}

function sameRecords(inst: Instance, pending: Pending) {
  if (inst.hooks.length !== pending.hooks.length) return false;
  for (let i = 0; i < inst.hooks.length; i++) {
    if (!shallowSame(inst.hooks[i].value, pending.hooks[i].value)) return false;
  }
  const keys = Object.keys(pending.props).filter((k) => !SKIPPED_PROPS.has(k));
  const old = Object.keys(inst.props).filter((k) => !SKIPPED_PROPS.has(k));
  if (keys.length !== old.length) return false;
  return keys.every((k) => {
    const value = pending.props[k];
    if (isReactElement(value)) return true;
    return shallowSame(inst.props[k], value);
  });
}

function flush() {
  const pending = changes;
  changes = null;
  if (!pending) return;
  const byInst = new Map(views().map((view) => [view.inst, view]));
  const change = (insts: Iterable<Instance>) =>
    [...insts].map((inst) => byInst.get(inst)).filter((view): view is View => !!view && !view.hidden);
  const mounted = change(pending.mounted);
  const changed = change(pending.changed);
  const unmounted = [...pending.unmounted.values()];
  if (mounted.length + changed.length + unmounted.length === 0) return;

  for (const subscriber of subscribers) {
    let picked: LiveChange = {
      mounted: mounted.map((view) => view.id),
      unmounted,
      changed: changed.map((view) => view.id),
    };
    if (subscriber.words) {
      const query = queryTokens(subscriber.words);
      const hit = (view: View) => entriesOf(view).some((entry) => coverage(entry, query) > 0);
      picked = {
        mounted: mounted.filter(hit).map((view) => view.id),
        unmounted: unmounted.filter((id) => query.some((token) => words(id).includes(token))),
        changed: changed.filter(hit).map((view) => view.id),
      };
      if (picked.mounted.length + picked.unmounted.length + picked.changed.length === 0) continue;
    }
    try {
      subscriber.listener(picked);
    } catch (error) {
      console.error(error);
    }
  }
}

function isReactElement(value: unknown) {
  return typeof value === "object" && value !== null && "$$typeof" in value;
}

function stem(word: string) {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function words(text: string) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(stem);
}

function queryTokens(text: string) {
  return words(text).filter((word) => !STOP_WORDS.has(word));
}

function labelAll(insts: Instance[]) {
  const counts = new Map<string, number>();
  const labels = new Map<Instance, string>();
  for (const inst of [...insts].sort((x, y) => x.uid - y.uid)) {
    const n = (counts.get(inst.meta.name) ?? 0) + 1;
    counts.set(inst.meta.name, n);
    labels.set(inst, n === 1 ? inst.meta.name : `${inst.meta.name}#${n}`);
  }
  return labels;
}

function connectedRoots(inst: Instance) {
  return [...inst.roots].filter((root) => root.isConnected);
}

function depthOf(inst: Instance) {
  let depth = 0;
  for (let parent = inst.parent; parent; parent = parent.parent) depth++;
  return depth;
}

function namingProps(props: Props) {
  const out: Record<string, string> = {};
  for (const key of NAMING_PROPS) {
    const value = props[key];
    if (typeof value !== "string") continue;
    const text = value.replace(/\s+/g, " ").trim();
    if (text && text.length <= NAMING_MAX) out[key] = text;
  }
  return out;
}

function views(): View[] {
  const insts = [...mountedSet];
  const labels = labelAll(insts);
  const children = new Map<Instance, Instance[]>();
  for (const inst of insts) {
    if (inst.parent && mountedSet.has(inst.parent)) {
      const list = children.get(inst.parent) ?? [];
      list.push(inst);
      children.set(inst.parent, list);
    }
  }

  const anchorsMemo = new Map<Instance, Element[]>();
  const anchorsOf = (inst: Instance): Element[] => {
    const known = anchorsMemo.get(inst);
    if (known) return known;
    anchorsMemo.set(inst, []);
    let found = connectedRoots(inst);
    if (found.length === 0) found = (children.get(inst) ?? []).flatMap(anchorsOf);
    anchorsMemo.set(inst, found);
    return found;
  };

  const marksMemo = new Map<Instance, Marks>();
  const marksOf = (inst: Instance): Marks => {
    const known = marksMemo.get(inst);
    if (known) return known;
    const anchors = anchorsOf(inst);
    let marks: Marks;
    if (anchors.length > 0) {
      const sentence = anchors.map((el) => el.closest(`[${CONFIRM}]`)?.getAttribute(CONFIRM)).find((text) => text !== undefined && text !== null);
      marks = {
        hidden: anchors.every((el) => el.closest(HIDDEN) !== null),
        secret: anchors.some((el) => el.closest(SECRET) !== null),
        ...(sentence !== undefined ? { confirm: confirmText(sentence) } : {}),
      };
    } else if (inst.parent && mountedSet.has(inst.parent)) {
      marks = marksOf(inst.parent);
    } else {
      marks = { hidden: false, secret: false };
    }
    marksMemo.set(inst, marks);
    return marks;
  };

  return insts.map((inst) => ({ inst, id: labels.get(inst)!, anchors: anchorsOf(inst), ...marksOf(inst) }));
}

function confirmText(sentence: string) {
  const text = sentence.replace(/\s+/g, " ").trim() || "This step needs a person.";
  return text.length > CONFIRM_MAX ? `${text.slice(0, CONFIRM_MAX)}…` : text;
}

function paramsOf(fn: unknown) {
  if (typeof fn !== "function") return "";
  const source = Function.prototype.toString.call(fn);
  const match = /^[^(]*\(([^)]*)\)/.exec(source) ?? /^\s*(?:async\s+)?([\w$]+)\s*=>/.exec(source);
  return match ? match[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim() : "";
}

function actionItems(all: View[]): ActionItem[] {
  const users = new Map<string, View[]>();
  for (const view of all) {
    for (const name of view.inst.meta.actions ?? []) {
      const list = users.get(name) ?? [];
      list.push(view);
      users.set(name, list);
    }
  }
  const list: ActionItem[] = [];
  for (const entry of registry.values()) {
    if (entry.kind !== "action") continue;
    let fn: unknown;
    try {
      fn = entry.get();
    } catch {
      continue;
    }
    if (typeof fn !== "function") continue;
    const mounted = users.get(entry.name) ?? [];
    if (mounted.length > 0 && mounted.every((view) => view.hidden)) continue;
    const marked = mounted.find((view) => view.confirm !== undefined)?.confirm;
    if (marked !== undefined) seenConfirm.set(entry.name, marked);
    const confirm = seenConfirm.get(entry.name);
    const action: LiveAction = {
      name: entry.name,
      file: entry.file,
      params: signatures.get(`${entry.file}#${entry.name}`) ?? paramsOf(fn),
      from: "module",
      consequential: true,
      ...(confirm !== undefined ? { confirm } : {}),
      call: fn as LiveAction["call"],
    };
    const using = mounted.filter((view) => !view.hidden);
    list.push({ action, key: entry.name, weight: using.length ? 3 : 0, views: using });
  }
  for (const view of all) {
    if (view.hidden) continue;
    for (const callback of callbacksOf(view)) {
      if (!callback.consequential) continue;
      const name = `${view.id}.${callback.name}`;
      if (view.confirm !== undefined) seenConfirm.set(name, view.confirm);
      const confirm = seenConfirm.get(name);
      const action: LiveAction = {
        name,
        file: view.inst.meta.file,
        params: paramsOf(callback.call),
        from: callback.from,
        consequential: true,
        ...(confirm !== undefined ? { confirm } : {}),
        call: callback.call,
      };
      const member = callback.from === "hook" && /[.[]/.test(callback.name);
      list.push({ action, key: `${view.inst.meta.name}.${callback.name}`, weight: member ? 1 : 2, views: [view] });
    }
  }
  return list;
}

function dataWeight(value: unknown): number {
  if (value === undefined || value === null) return 0;
  if (Array.isArray(value)) {
    if (value.length === 2 && typeof value[1] === "function") return Math.min(dataWeight(value[0]), 1);
    return value.some((item) => item !== null && typeof item === "object") ? 4 : 2;
  }
  if (typeof value === "object") return Object.values(value).some((item) => typeof item !== "function") ? 3 : 1;
  return 1;
}

function inScreen(inst: Instance): boolean {
  for (let at: Instance | null = inst; at && mountedSet.has(at); at = at.parent) if (at.meta.screen) return true;
  return false;
}

function sizeOf(value: unknown) {
  if (Array.isArray(value)) return value.length;
  return value !== null && typeof value === "object" ? Object.keys(value).length : 0;
}

function touches(view: View, near: Element[]) {
  return near.length > 0 && view.anchors.some((anchor) => near.some((el) => anchor.contains(el)));
}

function rank<T>(items: Ranked<T>[], fewerFirst: boolean): Ranked<T>[] {
  const groups = new Map<string, Ranked<T>>();
  for (const item of items) {
    const group = groups.get(item.key);
    if (!group) {
      groups.set(item.key, item);
      continue;
    }
    group.count += item.count;
    group.near ||= item.near;
    group.screen ||= item.screen;
  }
  return [...groups.values()].sort(
    (x, y) =>
      y.weight + (y.screen ? SCREEN_BONUS : 0) - x.weight - (x.screen ? SCREEN_BONUS : 0) ||
      Number(y.near) - Number(x.near) ||
      (fewerFirst ? x.count - y.count : y.count - x.count) ||
      y.size - x.size ||
      x.order - y.order
  );
}

function overview({ near = [], words: text, data = OVERVIEW_DATA, actions = OVERVIEW_ACTIONS }: OverviewOptions = {}): LiveOverview {
  const all = views();
  const shown = all.filter((view) => !view.hidden);
  const query = text && text.trim() ? queryTokens(text) : [];
  const fits = (tokens: string[]) => query.every((token) => tokens.includes(token));

  const dataRanked = rank(
    shown.flatMap((view) =>
      entriesOf(view).map((entry) => ({
        item: entry,
        key: `${entry.inst.meta.name}.${entry.name}`,
        weight: dataWeight(entry.value),
        near: touches(view, near),
        screen: inScreen(entry.inst),
        count: 1,
        size: sizeOf(entry.value),
        order: 0,
      }))
    ).map((item, order) => ({ ...item, order })),
    true
  );
  const secrets = pageSecrets();
  const picked: DataSummary[] = [];
  const seenShapes = new Set<string>();
  for (const group of dataRanked) {
    if (picked.length >= data) break;
    const summary = summaryOf(group.item, secrets);
    const shape = `${summary.shape}|${summary.count ?? ""}`;
    if (sizeOf(group.item.value) > 0 && seenShapes.has(shape)) continue;
    seenShapes.add(shape);
    picked.push(group.count > 1 ? { ...summary, instances: group.count } : summary);
  }

  const actionRanked = rank(
    actionItems(all)
      .filter((item) => !query.length || fits(words(item.key)))
      .map((item, order) => ({
        item: item.action,
        key: item.key,
        weight: item.weight,
        near: item.views.some((view) => touches(view, near)),
        screen: item.views.some((view) => inScreen(view.inst)),
        count: item.action.from === "module" ? Math.max(item.views.length, 1) : 1,
        size: 0,
        order,
      })),
    false
  );
  const keptActions = actionRanked.slice(0, actions);

  return {
    data: picked,
    moreData: dataRanked.length - picked.length,
    actions: keptActions.map((group) => (group.item.from !== "module" && group.count > 1 ? { ...group.item, instances: group.count } : group.item)),
    moreActions: actionRanked.length - keptActions.length,
  };
}

function guarded(value: unknown, secrets: Secrets, onFunction: (fn: LiveCallback["call"], key: string) => unknown, key = "", depth = 0, seen = new WeakSet<object>()): unknown {
  if (typeof value === "function") return onFunction(value as LiveCallback["call"], key);
  if (value && typeof value === "object" && !isReactElement(value) && (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    if (key && secretKey(key)) return REDACTED;
    if (secrets.all) return redactedCopy(value, secrets, key, depth);
    if (seen.has(value) || depth >= GUARD_DEPTH) return redactedCopy(value, secrets, key, depth);
    seen.add(value);
    if (Array.isArray(value)) return value.map((item) => guarded(item, secrets, onFunction, "", depth + 1, seen));
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = guarded(v, secrets, onFunction, k, depth + 1, seen);
    return out;
  }
  return redactedCopy(value, secrets, key, depth);
}

function visibleViews() {
  return views().filter((view) => !view.hidden);
}

function argText(value: unknown) {
  if (typeof value === "string") return JSON.stringify(value.length > 40 ? `${value.slice(0, 40)}…` : value);
  if (value === undefined) return "undefined";
  if (value === null || typeof value === "number" || typeof value === "boolean") return String(value);
  return Array.isArray(value) ? `array(${value.length})` : "{…}";
}

function entriesOf(view: View): Entry[] {
  const { inst, id } = view;
  const componentTokens = words(inst.meta.name);
  const entries: Entry[] = [];

  for (const [key, value] of Object.entries(inst.props)) {
    if (SKIPPED_PROPS.has(key) || value === undefined || typeof value === "function" || isReactElement(value)) continue;
    const nameTokens = words(key);
    entries.push({
      id: `${id}.${key}`,
      inst,
      name: key,
      from: `prop ${key}`,
      value,
      tokens: [...componentTokens, ...nameTokens],
      nameTokens,
    });
  }

  const seen = new Map<string, number>();
  for (const record of inst.hooks) {
    if (typeof record.value === "function") continue;
    const n = (seen.get(record.meta.name) ?? 0) + 1;
    seen.set(record.meta.name, n);
    const name = n === 1 ? record.meta.name : `${record.meta.name}#${n}`;
    const argWords = record.args.filter((arg): arg is string => typeof arg === "string").flatMap(words);
    const nameTokens = record.meta.passed ? namesOf(record.meta).flatMap(words) : [...words(record.meta.name.replace(/^use/, "")), ...argWords];
    entries.push({
      id: `${id}.${name}`,
      inst,
      name,
      from: record.meta.passed ?? (record.meta.module ? `hook ${record.meta.name} from ${record.meta.module}` : `hook ${record.meta.name}(${record.args.map(argText).join(", ")})`),
      value: record.value,
      tokens: [...componentTokens, ...nameTokens],
      nameTokens,
    });
  }
  return entries;
}

function coverage(entry: Entry, query: string[]) {
  return query.filter((token) => entry.tokens.includes(token)).length;
}

function precision(entry: Entry, query: string[]) {
  if (entry.nameTokens.length === 0) return 0;
  return entry.nameTokens.filter((token) => query.includes(token)).length / entry.nameTokens.length;
}

function allEntries(): Entry[] {
  return visibleViews().flatMap(entriesOf);
}

function secretView(inst: Instance) {
  return views().find((view) => view.inst === inst)?.secret ?? false;
}

function pageSecrets(): Secrets {
  const secrets = emptySecrets();
  if (typeof document === "undefined") return secrets;
  for (const field of document.querySelectorAll("input, textarea, select")) {
    const input = field as HTMLInputElement;
    const automatic =
      (input instanceof HTMLInputElement && input.type === "password") ||
      SECRET_AUTOCOMPLETE.test(input.autocomplete || input.getAttribute("autocomplete") || "");
    if (automatic || input.closest(SECRET)) addSecretText(secrets, input.value ?? "");
  }
  for (const region of document.querySelectorAll(SECRET)) {
    addSecretText(secrets, region.textContent ?? "");
    const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) addSecretText(secrets, node.textContent ?? "");
  }
  return secrets;
}

function ranked(text: string) {
  const entries = allEntries();
  const exact = entries.filter((entry) => entry.id === text.trim());
  if (exact.length > 0) return exact;
  const byComponent = entries.filter((entry) => entry.id.startsWith(`${text.trim()}.`));
  if (byComponent.length > 0) return byComponent;
  const query = queryTokens(text);
  if (query.length === 0) return [];
  let scored = entries
    .map((entry) => ({ entry, cover: coverage(entry, query), precise: precision(entry, query) }))
    .filter((item) => item.cover > 0);
  if (scored.length === 0) {
    scored = entries
      .map((entry) => {
        const content = contentWords(entry.value);
        return { entry, cover: query.filter((token) => content.has(token)).length, precise: 0 };
      })
      .filter((item) => item.cover > 0);
  }
  if (scored.length === 0) return [];
  const best = Math.max(...scored.map((item) => item.cover));
  const top = scored.filter((item) => item.cover === best);
  const named = top.filter((item) => item.precise > 0);
  return (named.length ? named : top)
    .sort((x, y) => y.precise - x.precise)
    .map((item) => item.entry);
}

function contentWords(value: unknown) {
  const found = new Set<string>();
  let strings = 0;
  const visit = (item: unknown, depth: number) => {
    if (strings >= CONTENT_STRINGS) return;
    if (typeof item === "string") {
      strings++;
      if (item.length <= CONTENT_LENGTH) for (const word of words(item)) found.add(word);
      return;
    }
    if (depth >= CONTENT_DEPTH || !item || typeof item !== "object" || isReactElement(item)) return;
    for (const child of Array.isArray(item) ? item.slice(0, SHALLOW_MAX) : Object.values(item)) visit(child, depth + 1);
  };
  visit(value, 0);
  return found;
}

function summaryOf(entry: Entry, secrets: Secrets): DataSummary {
  const local = secretView(entry.inst) ? { ...secrets, all: true } : secrets;
  const { shape, count, sample } = summarize(entry.value, local);
  const summary: DataSummary = { id: entry.id, component: entry.id.split(".")[0], from: entry.from, shape, sample };
  if (count !== undefined) summary.count = count;
  if (local.all) summary.note = "inside a secret mark: values are redacted";
  return summary;
}

function viewFor(component: string) {
  const all = visibleViews();
  return all.find((view) => view.id === component) ?? all.find((view) => view.inst.meta.name === component);
}

function callbacksOf(view: View): LiveCallback[] {
  const list: LiveCallback[] = [];
  for (const [key, value] of Object.entries(view.inst.props)) {
    if (typeof value !== "function" || SKIPPED_PROPS.has(key)) continue;
    list.push({ name: key, from: "prop", consequential: CONSEQUENTIAL_PROP.test(key), call: value as LiveCallback["call"] });
  }
  for (const record of view.inst.hooks) {
    if (record.meta.module || record.meta.passed) continue;
    const name = record.meta.name;
    const value = record.value;
    if (typeof value === "function") {
      list.push({ name, from: "hook", consequential: true, call: value as LiveCallback["call"] });
    } else if (value && typeof value === "object" && !isReactElement(value)) {
      const items = Array.isArray(value) ? value.slice(0, SHALLOW_MAX).map((v, i) => [`[${i}]`, v] as const) : Object.entries(value).map(([k, v]) => [`.${k}`, v] as const);
      for (const [suffix, item] of items) {
        if (typeof item === "function") list.push({ name: `${name}${suffix}`, from: "hook", consequential: true, call: item as LiveCallback["call"] });
      }
    }
  }
  return list;
}

export const live: Live = {
  mounted() {
    const all = views();
    const byInst = new Map(all.map((view) => [view.inst, view]));
    return all
      .filter((view) => !view.hidden)
      .map((view): MountedComponent => {
        let parent = view.inst.parent;
        while (parent && (!byInst.has(parent) || byInst.get(parent)!.hidden)) parent = parent.parent;
        return {
          id: view.id,
          name: view.inst.meta.name,
          file: view.inst.meta.file,
          line: view.inst.meta.line,
          screen: view.inst.meta.screen,
          parent: parent ? byInst.get(parent)!.id : null,
          data: entriesOf(view).map((entry) => entry.id),
          callbacks: callbacksOf(view).map((callback) => callback.name),
        };
      });
  },

  data(text?: string) {
    const secrets = pageSecrets();
    const entries = text && text.trim() ? ranked(text) : allEntries();
    return entries.slice(0, MAX_DATA_ENTRIES).map((entry) => summaryOf(entry, secrets));
  },

  read(text: string) {
    const entries = ranked(text);
    if (entries.length === 0) {
      const ids = allEntries().map((entry) => entry.id);
      throw new Error(`no data on the page matches "${text}". Data here: ${ids.join(", ") || "none"}`);
    }
    const query = queryTokens(text);
    const best = precision(entries[0], query);
    const tied = entries.filter((entry) => precision(entry, query) === best);
    const distinct = tied.filter((entry, i) => tied.findIndex((other) => Object.is(other.value, entry.value)) === i);
    if (distinct.length > 1) {
      throw new Error(`several data match "${text}": ${distinct.map((entry) => entry.id).join(", ")}. Name one.`);
    }
    const entry = entries[0];
    const secrets = pageSecrets();
    if (secretView(entry.inst)) secrets.all = true;
    return redactedCopy(entry.value, secrets);
  },

  subscribe(first: string | Listener, second?: Listener) {
    const subscriber: Subscriber =
      typeof first === "function" ? { listener: first } : { words: first, listener: second! };
    subscribers.add(subscriber);
    return () => {
      subscribers.delete(subscriber);
    };
  },

  callbacks(component: string) {
    const view = viewFor(component);
    return view ? callbacksOf(view) : [];
  },

  actions() {
    return actionItems(views()).map((item) => item.action);
  },

  overview,

  hooks() {
    const out: Record<string, (...args: unknown[]) => unknown> = {};
    for (const entry of registry.values()) {
      if (entry.kind !== "hook" || entry.name in out) continue;
      try {
        const fn = entry.get();
        if (typeof fn === "function") out[entry.name] = fn as (...args: unknown[]) => unknown;
      } catch {}
    }
    return out;
  },

  guard(value, onFunction) {
    return guarded(value, pageSecrets(), onFunction);
  },

  propsAt(el: Element) {
    const around: { inst: Instance; root: Element }[] = [];
    for (const inst of mountedSet) {
      let root: Element | null = null;
      for (const candidate of connectedRoots(inst)) {
        if (candidate.contains(el) && (!root || root.contains(candidate))) root = candidate;
      }
      if (root) around.push({ inst, root });
    }
    around.sort((x, y) => (x.root === y.root ? depthOf(y.inst) - depthOf(x.inst) : x.root.contains(y.root) ? 1 : -1));
    return around.map(({ inst, root }) => ({ component: inst.meta.name, root, props: namingProps(inst.props) }));
  },

  element(component: string) {
    const view = viewFor(component);
    if (!view) return null;
    const own = connectedRoots(view.inst);
    if (own.length > 0) return own[0];
    const stack = [...mountedSet].filter((inst) => inst.parent === view.inst);
    while (stack.length > 0) {
      const inst = stack.shift()!;
      const roots = connectedRoots(inst);
      if (roots.length > 0) return roots[0];
      stack.push(...[...mountedSet].filter((child) => child.parent === inst));
    }
    return null;
  },
};
