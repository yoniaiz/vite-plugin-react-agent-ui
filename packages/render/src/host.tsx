import { createBox, type Box, type BoxBudget } from "@agent-ui/box";
import { checkMarkup, parseMarkup, type CheckVocabulary, type MarkupMessage } from "@agent-ui/markup";
import {
  createElement,
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useReducer,
  useState,
  useSyncExternalStore,
  type FunctionComponent,
} from "react";
import { createPortal } from "react-dom";
import { Notices, Surface, type FrameView, type Notice, type SurfaceKind, type SurfaceProps, type ViewStatus } from "./frame.tsx";
import { readKept, writeKept, type KeptView } from "./kept.ts";
import { measureLayout, type LayoutFacts } from "./layout.ts";
import { activeMount, markedSurfaces, placeFor, setMountedHost, subscribeMounts } from "./mount.tsx";
import { checkedText, declaresComponent, FRAGMENT_OPEN, isComponentWrapper, prepareSource, type ComponentTable } from "./source.ts";
import { adoptFrameStyles } from "./styles.ts";
import { readFrameTokens, type FrameTokens, type TokenInput } from "./tokens.ts";
import { createViewGuard } from "./urls.ts";

export interface RenderHostOptions {
  components: ComponentTable;
  vocabulary?: CheckVocabulary;
  tokens?: TokenInput[];
  capabilities?: Record<string, unknown>;
  viewCapabilities?: (view: { id: string; title: string }) => Record<string, unknown>;
  network?: () => boolean;
  keep?: boolean;
  budget?: BoxBudget;
  mountTimeoutMs?: number;
  renderTimeoutMs?: number;
  document?: Document;
}

export interface ViewInput {
  title: string;
  source: string;
  surface?: string;
  beside?: { element: Element; words: string };
}

export type RenderMessageKind =
  | MarkupMessage["kind"]
  | "unavailable"
  | "threw"
  | "box"
  | "no-mount"
  | "no-surface"
  | "unknown-view"
  | "timeout"
  | "superseded"
  | "url-dropped";

export interface RenderMessage {
  kind: RenderMessageKind;
  message: string;
  line?: number;
  column?: number;
  component?: string;
  prop?: string;
}

export interface Shown {
  surface: string;
  title: string;
  tabs: string[];
  text: string;
}

export type RenderResult =
  | { id: string; shown: Shown; layout: LayoutFacts; warnings?: RenderMessage[] }
  | { id?: string; errors: RenderMessage[]; warnings?: RenderMessage[] };

export interface UndoResult {
  undone: "render" | "replace" | "remove" | null;
  id?: string;
  result?: RenderResult;
}

export interface CloseEvent {
  surface: string;
  views: string[];
  by: "user" | "agent";
}

export interface ViewInfo {
  id: string;
  title: string;
  surface: string;
  status: ViewStatus;
  versions: number;
  kept: boolean;
}

export interface RenderHost {
  render(view: ViewInput): Promise<RenderResult>;
  replace(id: string, view: ViewInput): Promise<RenderResult>;
  update(id: string, props: Record<string, unknown>): Promise<RenderResult>;
  remove(id: string): boolean;
  undo(id?: string): Promise<UndoResult>;
  keep(id: string): boolean;
  unkeep(id: string): boolean;
  restored(): Promise<RenderResult[]>;
  notices(): string[];
  open(surface?: string): void;
  close(surface?: string): void;
  onClose(listener: (event: CloseEvent) => void): () => void;
  views(): ViewInfo[];
  dispose(): void;
}

type Place =
  | { kind: "panel" | "modal"; key: "panel" | "modal"; label: string }
  | { kind: "marked"; key: string; label: string; name: string }
  | { kind: "beside"; key: string; label: string; words: string; anchor: Element; container: HTMLElement };

interface Version {
  title: string;
  source: string;
  place: Place;
}

interface ViewRecord extends FrameView {
  place: Place;
  versions: Version[];
}

type Operation =
  | { kind: "render"; id: string }
  | { kind: "replace"; id: string }
  | { kind: "remove"; id: string; record: ViewRecord; index: number };

interface State {
  views: ViewRecord[];
  open: Record<string, boolean>;
  active: Record<string, string | undefined>;
  tokens: FrameTokens | null;
  notices: Notice[];
}

type Outcome = { error?: unknown; componentStack?: string };

interface Pending {
  token: number;
  resolve(outcome: Outcome): void;
}

const HOOKS = { useState, useReducer, useMemo, useCallback, useEffect, useLayoutEffect, useId };
const DEFAULT_TITLE = "Assistant view";
const MOUNT_TIMEOUT_MS = 5000;
const RENDER_TIMEOUT_MS = 15_000;
const SHOWN_TEXT = 300;
const PANEL: Place = { kind: "panel", key: "panel", label: "the side panel" };
const MODAL: Place = { kind: "modal", key: "modal", label: "a dialog" };
const COMPONENT_IN_STACK = /^\s*(?:at|in)\s+([A-Z][\w$.]*)/gm;
const DECLARATION = /^\s*(?:export\s+default\s+)?(?:async\s+)?(?:function\s+([A-Z][\w$]*)|(?:const|let|var)\s+([A-Z][\w$]*)\s*=)/;
const OWN_FRAMES = new Set(["ViewBoundary", "Surface", "Frame", "ViewBody", "Surfaces", "AgentUIMount", "Place", "SurfaceMount"]);
const SECRET_FIELDS = 'input[type="password"], input[autocomplete^="cc-"], [data-agent-secret] input, [data-agent-secret] textarea';
const SECRET_REGIONS = "[data-agent-secret]";
const SECRET_LABELS = "label, legend, button, h1, h2, h3, h4, h5, h6, [role=heading]";
const SECRET_MIN = 4;
const INLINE_DISPLAY = /^(inline|contents|table-|list-item$|ruby)/;

function componentAt(source: string, line: number | undefined, componentStack: string | undefined): string | undefined {
  if (line !== undefined) {
    const lines = source.split("\n").slice(0, line).reverse();
    for (const text of lines) {
      const match = DECLARATION.exec(text);
      if (match) return match[1] ?? match[2];
    }
  }
  for (const match of (componentStack ?? "").matchAll(COMPONENT_IN_STACK)) {
    if (!OWN_FRAMES.has(match[1])) return match[1];
  }
  return undefined;
}

function toMessage(message: MarkupMessage): RenderMessage {
  const { severity: _severity, ...rest } = message;
  return rest;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function nextFrame(win: Window) {
  return new Promise<void>((resolve) => {
    const timer = win.setTimeout(resolve, 100);
    win.requestAnimationFrame(() => {
      win.clearTimeout(timer);
      resolve();
    });
  });
}

function staleReason(error: RenderMessage | undefined): string {
  if (error?.kind === "unknown-component" && error.component) return `it uses <${error.component}>, which the app no longer has`;
  if (error?.kind === "unknown-prop" && error.component && error.prop) return `<${error.component}> no longer takes ${error.prop}`;
  if (error?.kind === "missing-prop" && error.component && error.prop) return `<${error.component}> now needs ${error.prop}`;
  if (error?.kind === "value-not-allowed" && error.component) return `<${error.component}> no longer takes one of its values`;
  return "it no longer fits the app's components";
}

function surfaceKind(place: Place): SurfaceKind {
  return place.kind === "panel" || place.kind === "modal" ? place.kind : "inline";
}

function surfaceName(place: Place): string {
  if (place.kind === "marked") return place.name;
  if (place.kind === "beside") return `beside ${JSON.stringify(place.words)}`;
  return place.kind;
}

function keptSurface(place: Place): string | null {
  return place.kind === "beside" ? null : place.kind === "marked" ? place.name : place.kind;
}

export function createRenderHost(options: RenderHostOptions): RenderHost {
  const doc = options.document ?? document;
  const win = doc.defaultView ?? window;
  const mountTimeout = options.mountTimeoutMs ?? MOUNT_TIMEOUT_MS;
  const renderTimeout = options.renderTimeoutMs ?? RENDER_TIMEOUT_MS;
  const keeping = options.keep ?? true;

  let state: State = { views: [], open: {}, active: {}, tokens: null, notices: [] };
  let nextId = 1;
  let nextBeside = 1;
  let nextNotice = 1;
  let disposed = false;
  let container: HTMLElement | null = null;
  const listeners = new Set<() => void>();
  const closeListeners = new Set<(event: CloseEvent) => void>();
  const operations: Operation[] = [];
  const pending = new Map<string, Pending>();
  const boxes = new Map<string, Box>();
  const disposeTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const contents = new Map<string, HTMLElement>();
  const viewports = new Map<string, HTMLElement>();
  const dropped = new Map<string, Set<string>>();

  const set = (next: Partial<State>) => {
    state = { ...state, ...next };
    for (const listener of [...listeners]) listener();
  };

  const subscribeState = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const snapshotState = () => state;

  const updateView = (id: string, change: Partial<ViewRecord>) => {
    set({ views: state.views.map((view) => (view.id === id ? { ...view, ...change } : view)) });
  };

  const find = (id: string) => state.views.find((view) => view.id === id);

  const boxKey = (id: string, token: number) => `${id}:${token}`;

  const disposeBox = (key: string) => {
    clearTimeout(disposeTimers.get(key));
    disposeTimers.delete(key);
    boxes.get(key)?.dispose();
    boxes.delete(key);
  };

  const disposeBoxesOf = (id: string) => {
    for (const key of [...boxes.keys()]) if (key.startsWith(`${id}:`)) disposeBox(key);
  };

  const ensureContainer = () => {
    if (container?.isConnected) return container;
    container = doc.createElement("div");
    container.setAttribute("data-agent-ui", "surfaces");
    doc.body.append(container);
    adoptFrameStyles(doc);
    return container;
  };

  const ensureTokens = () => {
    if (!state.tokens) set({ tokens: readFrameTokens(doc, options.tokens) });
  };

  const notify = (text: string) => {
    ensureContainer();
    ensureTokens();
    set({ notices: [...state.notices, { id: nextNotice++, text }] });
  };

  const activate = (view: ViewRecord) => {
    set({ active: { ...state.active, [view.place.key]: view.id }, open: { ...state.open, [view.place.key]: true } });
  };

  const surfaceProps = (snapshot: State, place: Place, views: ViewRecord[], tokens: FrameTokens): SurfaceProps => ({
    kind: surfaceKind(place),
    surface: place.key,
    label: place.label,
    open: snapshot.open[place.key] ?? true,
    views,
    activeId: snapshot.active[place.key],
    tokens,
    onSelect: (id) => {
      const view = find(id);
      if (view) set({ active: { ...state.active, [view.place.key]: id } });
    },
    onUndo: (id) => void undo(id),
    onKeep: (id) => (find(id)?.kept ? unkeep(id) : keep(id)),
    onClose: (surface) => closeSurface(surface, "user"),
    onCommitted: (id, token) => settle(id, token, {}),
    onError: (id, token, error, componentStack) => settle(id, token, { error, componentStack }),
    onContent: (id, element) => (element ? contents.set(id, element) : contents.delete(id)),
    onViewport: (surface, element) => (element ? viewports.set(surface, element) : viewports.delete(surface)),
    onMounted: (id, token, mounted) => {
      const key = boxKey(id, token);
      clearTimeout(disposeTimers.get(key));
      disposeTimers.delete(key);
      if (!mounted) {
        disposeTimers.set(
          key,
          setTimeout(() => {
            if (find(id)?.token !== token) disposeBox(key);
          }, 0),
        );
      }
    },
  });

  function Surfaces() {
    const snapshot = useSyncExternalStore(subscribeState, snapshotState, snapshotState);
    if (!snapshot.tokens) return null;
    const tokens = snapshot.tokens;
    const overlays = [PANEL, MODAL].map((place) =>
      createElement(Surface, { key: place.key, ...surfaceProps(snapshot, place, snapshot.views.filter((view) => view.place.key === place.key), tokens) }),
    );
    const beside = snapshot.views
      .filter((view) => view.place.kind === "beside")
      .map((view) => {
        const place = view.place as Extract<Place, { kind: "beside" }>;
        return createPortal(createElement(Surface, surfaceProps(snapshot, place, [view], tokens)), place.container, place.key);
      });
    const notices = createElement(Notices, {
      key: "notices",
      notices: snapshot.notices,
      tokens,
      onDismiss: (id: number) => set({ notices: state.notices.filter((notice) => notice.id !== id) }),
    });
    return createElement(Fragment, null, createPortal([...overlays, notices], ensureContainer()), ...beside);
  }

  function Place({ name }: { name: string }) {
    const snapshot = useSyncExternalStore(subscribeState, snapshotState, snapshotState);
    const key = `marked:${name}`;
    const views = snapshot.views.filter((view) => view.place.key === key);
    if (!snapshot.tokens || views.length === 0) return null;
    return createElement(Surface, surfaceProps(snapshot, views[0].place, views, snapshot.tokens));
  }

  setMountedHost({ Surfaces, Place });

  function settle(id: string, token: number, outcome: Outcome) {
    const waiting = pending.get(id);
    if (outcome.error !== undefined) {
      const view = find(id);
      if (view && view.token === token) {
        updateView(id, { status: "error", error: { message: errorText(outcome.error) } });
        disposeBox(boxKey(id, token));
      }
    }
    if (waiting && waiting.token === token) {
      pending.delete(id);
      waiting.resolve(outcome);
    }
  }

  function waitFor(ready: () => boolean, timeout: number | null): Promise<boolean> {
    if (ready()) return Promise.resolve(true);
    return new Promise((resolve) => {
      const timer = timeout === null ? undefined : setTimeout(() => {
        unsubscribe();
        resolve(ready());
      }, timeout);
      const unsubscribe = subscribeMounts(() => {
        if (!ready()) return;
        clearTimeout(timer);
        unsubscribe();
        resolve(true);
      });
    });
  }

  function surfacesNow() {
    const names = [...new Set(markedSurfaces().map((place) => JSON.stringify(place.name)))];
    return `The surfaces on screen now: "panel", "modal"${names.length ? `, ${names.join(", ")}` : ""}.`;
  }

  function placeOf(input: ViewInput, current?: Place): Place | RenderMessage {
    if (input.beside) {
      if (current?.kind === "beside" && current.anchor === blockOf(input.beside.element)) return current;
      const anchor = blockOf(input.beside.element);
      const box = doc.createElement("div");
      box.setAttribute("data-agent-ui-in-place", "");
      return { kind: "beside", key: `beside:${nextBeside++}`, label: `the page, beside ${JSON.stringify(input.beside.words)}`, words: input.beside.words, anchor, container: box };
    }
    const name = input.surface?.trim();
    if (!name) return current ?? PANEL;
    if (name === "panel") return PANEL;
    if (name === "modal") return MODAL;
    return { kind: "marked", key: `marked:${name}`, label: JSON.stringify(name), name };
  }

  function blockOf(element: Element): Element {
    let current: Element = element;
    while (current.parentElement && current.parentElement !== doc.body) {
      if (!INLINE_DISPLAY.test(win.getComputedStyle(current).display)) return current;
      current = current.parentElement;
    }
    return current;
  }

  function attach(place: Place) {
    if (place.kind !== "beside" || place.container.isConnected) return true;
    if (!place.anchor.isConnected) return false;
    place.anchor.after(place.container);
    return true;
  }

  function detach(place: Place) {
    if (place.kind === "beside") place.container.remove();
  }

  function check(source: string) {
    const shift = declaresComponent(source) ? 0 : FRAGMENT_OPEN.length;
    const unshift = (message: MarkupMessage) => toMessage(message.line === 1 && shift ? { ...message, column: Math.max(1, message.column - shift) } : message);
    const parsed = parseMarkup(checkedText(source));
    if ("errors" in parsed) return { errors: parsed.errors.map(unshift), warnings: [] as RenderMessage[] };
    let warnings: RenderMessage[] = [];
    if (options.vocabulary) {
      const checked = checkMarkup(parsed.tree, options.vocabulary);
      warnings = checked.warnings.map(unshift);
      if (!checked.ok) return { errors: checked.errors.map(unshift), warnings };
    }
    const prepared = prepareSource(source, parsed.tree, options.components, createElement as never);
    if (prepared.missing.length > 0) {
      const errors = prepared.missing.map<RenderMessage>((item) => ({
        kind: "unavailable",
        line: item.line,
        column: item.line === 1 ? Math.max(1, item.column - shift) : item.column,
        component: item.name,
        message: options.vocabulary
          ? `<${item.name}> is in the app's vocabulary but was not handed to the renderer, so it cannot be shown yet. Use another component.`
          : `Unknown component <${item.name}>. Only the app's own components can be rendered.`,
      }));
      return { errors, warnings };
    }
    return { prepared, warnings };
  }

  function shownFor(view: ViewRecord): Shown {
    const element = contents.get(view.id);
    const text = (element?.innerText ?? element?.textContent ?? "").replace(/\s+/g, " ").trim();
    return {
      surface: surfaceName(view.place),
      title: view.title,
      tabs: state.views.filter((other) => other.place.key === view.place.key).map((other) => other.title),
      text: text.length > SHOWN_TEXT ? `${text.slice(0, SHOWN_TEXT)}…` : text,
    };
  }

  function urlWarnings(id: string): RenderMessage[] {
    return [...(dropped.get(id) ?? [])].map((message) => ({ kind: "url-dropped", message }));
  }

  function withWarnings(base: RenderMessage[], id: string) {
    const all = [...base, ...urlWarnings(id)];
    return all.length > 0 ? { warnings: all } : {};
  }

  function secretIn(source: string): boolean {
    const values = new Set<string>();
    for (const field of doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(SECRET_FIELDS)) values.add(field.value);
    for (const region of doc.querySelectorAll(SECRET_REGIONS)) {
      const walker = doc.createTreeWalker(region, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.parentElement?.closest(SECRET_LABELS)) values.add(node.textContent ?? "");
      }
    }
    return [...values].some((value) => value.trim().length >= SECRET_MIN && source.includes(value.trim()));
  }

  function storeKept(view: ViewRecord) {
    const surface = keptSurface(view.place);
    const version = view.versions[view.versions.length - 1];
    if (!view.kept || !surface) return;
    if (secretIn(version.source)) {
      unkeep(view.id);
      notify(`“${view.title}” is no longer kept: its new version holds a value from a secret field.`);
      return;
    }
    const entry: KeptView = { key: view.kept, title: version.title, source: version.source, surface, savedAt: new Date().toISOString() };
    const others = readKept().filter((item) => item.key !== view.kept);
    try {
      writeKept([...others, entry]);
    } catch (error) {
      notify(`“${view.title}” could not be kept: ${errorText(error)}.`);
    }
  }

  function keep(id: string): boolean {
    const view = find(id);
    if (!view || !keeping || view.kept || view.status !== "ready" || !keptSurface(view.place)) return false;
    if (secretIn(view.versions[view.versions.length - 1].source)) {
      notify(`“${view.title}” was not kept: it holds a value from a secret field on this page.`);
      return false;
    }
    const key = `kept-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    updateView(id, { kept: key });
    storeKept(find(id)!);
    return Boolean(find(id)?.kept);
  }

  function unkeep(id: string): boolean {
    const view = find(id);
    if (!view?.kept) return false;
    const key = view.kept;
    updateView(id, { kept: undefined });
    try {
      writeKept(readKept().filter((item) => item.key !== key));
    } catch {}
    return true;
  }

  async function build(id: string, { wait = false } = {}): Promise<RenderResult> {
    const view = find(id);
    if (!view) return { errors: [{ kind: "unknown-view", message: `There is no view with id "${id}".` }] };
    const version = view.versions[view.versions.length - 1];
    const checked = check(version.source);
    const warnings = checked.warnings.length > 0 ? { warnings: checked.warnings } : {};
    if (!("prepared" in checked) || !checked.prepared) return { id, errors: checked.errors ?? [], ...warnings };

    if (version.place.kind === "marked") {
      const name = version.place.name;
      if (!(await waitFor(() => Boolean(placeFor(name)), wait ? null : 0))) {
        return { id, errors: [{ kind: "no-surface", message: `There is no surface named ${JSON.stringify(name)} on this screen. ${surfacesNow()}` }] };
      }
    } else if (!attach(version.place)) {
      return { id, errors: [{ kind: "no-surface", message: `What the view was placed beside is no longer on the page. ${surfacesNow()}` }] };
    }

    const token = view.token + 1;
    if (view.place.key !== version.place.key) detach(view.place);
    updateView(id, { token, status: "building", component: undefined, error: undefined, title: version.title, place: version.place, keepable: keeping && Boolean(keptSurface(version.place)) });
    set({ tokens: readFrameTokens(doc, options.tokens) });
    ensureContainer();
    activate(find(id)!);

    const fail = (message: RenderMessage): RenderResult => {
      if (find(id)?.token === token) updateView(id, { status: "error", error: { message: message.message } });
      return { id, errors: [message], ...withWarnings(checked.warnings, id) };
    };

    let box: Box;
    try {
      const own = options.viewCapabilities?.({ id, title: version.title }) ?? {};
      box = await createBox({ capabilities: { ...HOOKS, ...options.capabilities, ...own, ...checked.prepared.capabilities }, budget: options.budget });
    } catch (error) {
      return fail({ kind: "box", message: `The closed box could not start: ${errorText(error)}` });
    }
    if (disposed || find(id)?.token !== token) {
      box.dispose();
      return { id, errors: [{ kind: "superseded", message: "A newer change to this view replaced this one before it was shown." }] };
    }

    const defined = box.defineComponent(checked.prepared.code);
    if ("error" in defined) {
      box.dispose();
      return fail({ kind: "box", message: defined.error.message, ...(defined.error.line ? { line: defined.error.line } : {}) });
    }
    const key = boxKey(id, token);
    boxes.set(key, box);

    const drops = new Set<string>();
    dropped.set(id, drops);
    const guard = createViewGuard({
      network: () => options.network?.() ?? false,
      isWrapper: isComponentWrapper,
      report: (message) => drops.add(message),
      origin: win.location.origin,
    });

    const outcome = new Promise<Outcome>((resolve) => {
      pending.set(id, { token, resolve });
      setTimeout(() => {
        if (pending.get(id)?.token === token) {
          pending.delete(id);
          resolve({ error: new Error(`The view did not finish rendering within ${renderTimeout} ms.`) });
        }
      }, renderTimeout);
    });
    updateView(id, { status: "ready", component: guard.component(defined.value as FunctionComponent<Record<string, unknown>>) });
    const result = await outcome;
    if (find(id)?.token !== token) {
      return { id, errors: [{ kind: "superseded", message: "The view was changed or removed before it finished rendering." }] };
    }

    if (result.error !== undefined) {
      const error = result.error as { line?: number };
      const line = typeof error?.line === "number" ? error.line : undefined;
      const component = componentAt(version.source, line, result.componentStack);
      const message: RenderMessage = {
        kind: result.componentStack === undefined ? "timeout" : "threw",
        message: component ? `${errorText(result.error)} (thrown while rendering <${component}>)` : errorText(result.error),
        ...(line !== undefined ? { line } : {}),
        ...(component ? { component } : {}),
      };
      return fail(message);
    }

    await nextFrame(win);
    await nextFrame(win);
    const current = find(id);
    const content = contents.get(id);
    const viewport = current ? viewports.get(current.place.key) : undefined;
    if (!current || !content || !viewport) return { id, errors: [{ kind: "superseded", message: "The view was removed before it was shown." }] };
    if (current.kept) storeKept(current);
    return { id, shown: shownFor(current), layout: measureLayout(content, viewport), ...withWarnings(checked.warnings, id) };
  }

  async function show(id: string | null, input: ViewInput): Promise<RenderResult> {
    if (disposed) return { errors: [{ kind: "no-mount", message: "The render host was disposed." }] };
    const existing = id === null ? undefined : find(id);
    if (id !== null && !existing) return { errors: [{ kind: "unknown-view", message: `There is no view with id "${id}". Render a new one instead.` }] };
    const checked = check(input.source);
    if (!("prepared" in checked)) return { errors: checked.errors ?? [], ...(checked.warnings.length ? { warnings: checked.warnings } : {}) };
    const place = placeOf(input, existing?.place);
    if ("message" in place) return { errors: [place] };
    const version: Version = { title: input.title?.trim() || DEFAULT_TITLE, source: input.source, place };
    if (place.kind === "marked" && !placeFor(place.name)) {
      return { errors: [{ kind: "no-surface", message: `There is no surface named ${JSON.stringify(place.name)} on this screen. ${surfacesNow()}` }] };
    }
    if (place.kind !== "marked" && !(await waitFor(() => Boolean(activeMount()), mountTimeout))) {
      return {
        errors: [
          {
            kind: "no-mount",
            message: "There is no place in the app to render into: no agent UI mount is in the app's tree. The page may still be loading.",
          },
        ],
      };
    }

    if (!existing) {
      const record: ViewRecord = { id: `view-${nextId++}`, title: version.title, place, status: "building", token: 0, versions: [version] };
      set({ views: [...state.views, record] });
      operations.push({ kind: "render", id: record.id });
      return build(record.id);
    }
    updateView(existing.id, { versions: [...existing.versions, version] });
    operations.push({ kind: "replace", id: existing.id });
    return build(existing.id);
  }

  async function updateProps(id: string, props: Record<string, unknown>): Promise<RenderResult> {
    const view = find(id);
    if (!view) return { errors: [{ kind: "unknown-view", message: `There is no view with id "${id}".` }] };
    if (view.status !== "ready") return { id, errors: [{ kind: "unknown-view", message: `The view "${id}" is ${view.status === "error" ? "in its error state; replace it" : "still building"}.` }] };
    updateView(id, { props: { ...view.props, ...props } });
    await nextFrame(win);
    await nextFrame(win);
    const current = find(id);
    const content = contents.get(id);
    const viewport = current ? viewports.get(current.place.key) : undefined;
    if (!current || !content || !viewport) return { id, errors: [{ kind: "superseded", message: "The view was removed before it was shown." }] };
    if (current.status === "error") return { id, errors: [{ kind: "threw", message: current.error?.message ?? "The view threw with its new props." }] };
    return { id, shown: shownFor(current), layout: measureLayout(content, viewport), ...withWarnings([], id) };
  }

  function drop(id: string) {
    const view = find(id);
    if (!view) return;
    pending.get(id)?.resolve({ error: new Error("removed") });
    pending.delete(id);
    if (view.kept) unkeep(id);
    const views = state.views.filter((other) => other.id !== id);
    const active = { ...state.active };
    if (active[view.place.key] === id) active[view.place.key] = views.filter((other) => other.place.key === view.place.key).at(-1)?.id;
    set({ views, active });
    detach(view.place);
    disposeBoxesOf(id);
    dropped.delete(id);
  }

  async function undo(id?: string): Promise<UndoResult> {
    let index = operations.length - 1;
    while (id !== undefined && index >= 0 && operations[index].id !== id) index -= 1;
    if (index < 0) {
      if (id !== undefined && find(id)) {
        drop(id);
        return { undone: "render", id };
      }
      return { undone: null };
    }
    const [operation] = operations.splice(index, 1);
    if (operation.kind === "render") {
      drop(operation.id);
      return { undone: "render", id: operation.id };
    }
    if (operation.kind === "replace") {
      const view = find(operation.id);
      if (!view) return { undone: "replace", id: operation.id };
      updateView(operation.id, { versions: view.versions.slice(0, -1) });
      return { undone: "replace", id: operation.id, result: await build(operation.id) };
    }
    const views = [...state.views];
    views.splice(Math.min(operation.index, views.length), 0, { ...operation.record, kept: undefined, status: "building", component: undefined });
    set({ views });
    return { undone: "remove", id: operation.id, result: await build(operation.id) };
  }

  function closeSurface(surface: string, by: CloseEvent["by"]) {
    if (state.open[surface] === false) return;
    set({ open: { ...state.open, [surface]: false } });
    const event: CloseEvent = { surface, views: state.views.filter((view) => view.place.key === surface).map((view) => view.id), by };
    for (const listener of [...closeListeners]) listener(event);
  }

  function keyFor(surface: string) {
    return surface === "panel" || surface === "modal" ? surface : `marked:${surface}`;
  }

  async function restore(): Promise<RenderResult[]> {
    if (!keeping) return [];
    const entries = readKept();
    const results: RenderResult[] = [];
    const left: KeptView[] = [];
    const builds: Promise<RenderResult>[] = [];
    for (const entry of entries) {
      const checked = check(entry.source);
      if (!("prepared" in checked)) {
        notify(`The kept view “${entry.title}” was removed: ${staleReason(checked.errors?.[0])}.`);
        results.push({ errors: checked.errors ?? [] });
        continue;
      }
      left.push(entry);
      const place = placeOf({ title: entry.title, source: entry.source, surface: entry.surface });
      if ("message" in place) continue;
      if (place.kind !== "marked") await waitFor(() => Boolean(activeMount()), null);
      const version: Version = { title: entry.title, source: entry.source, place };
      const record: ViewRecord = { id: `view-${nextId++}`, title: entry.title, place, status: "building", token: 0, versions: [version], kept: entry.key, keepable: true };
      set({ views: [...state.views, record] });
      builds.push(build(record.id, { wait: true }));
    }
    if (left.length !== entries.length) {
      try {
        writeKept(left);
      } catch {}
    }
    return [...results, ...(await Promise.all(builds))];
  }

  const restoring = restore();

  return {
    render: (view) => show(null, view),
    replace: (id, view) => show(id, view),
    update: updateProps,
    remove(id) {
      const index = state.views.findIndex((view) => view.id === id);
      if (index < 0) return false;
      operations.push({ kind: "remove", id, record: state.views[index], index });
      drop(id);
      return true;
    },
    undo,
    keep,
    unkeep,
    restored: () => restoring,
    notices: () => state.notices.map((notice) => notice.text),
    open(surface = "panel") {
      set({ open: { ...state.open, [keyFor(surface)]: true } });
    },
    close(surface = "panel") {
      closeSurface(keyFor(surface), "agent");
    },
    onClose(listener) {
      closeListeners.add(listener);
      return () => closeListeners.delete(listener);
    },
    views: () =>
      state.views.map((view) => ({
        id: view.id,
        title: view.title,
        surface: surfaceName(view.place),
        status: view.status,
        versions: view.versions.length,
        kept: Boolean(view.kept),
      })),
    dispose() {
      disposed = true;
      setMountedHost(null);
      for (const key of [...boxes.keys()]) disposeBox(key);
      for (const waiting of pending.values()) waiting.resolve({ error: new Error("disposed") });
      pending.clear();
      for (const view of state.views) detach(view.place);
      set({ views: [] });
      container?.remove();
      container = null;
    },
  };
}
