import {
  createContext,
  createElement,
  forwardRef,
  Fragment,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ForwardedRef,
  type ReactNode,
} from "react";

export type MountKind = "routes" | "render";

export interface MountedHost {
  Surfaces: ComponentType;
  Place?: ComponentType<{ name: string }>;
}

export interface MarkedPlace {
  name: string;
  element: Element;
}

interface MountEntry {
  id: number;
  kind: MountKind;
}

interface PlaceEntry extends MarkedPlace {
  id: number;
}

interface Registry {
  mounts: MountEntry[];
  places?: PlaceEntry[];
  host: MountedHost | null;
  nextId: number;
  version: number;
  listeners: Set<() => void>;
}

type RouteLike = Record<string, unknown> & {
  Component?: ComponentType | null;
  element?: ReactNode;
  ErrorBoundary?: ComponentType | null;
  errorElement?: ReactNode;
  lazy?: unknown;
};

const PRIORITY: Record<MountKind, number> = { routes: 2, render: 1 };
const SURFACE_ATTRIBUTE = "data-agent-surface";
const REGISTRY_KEY = Symbol.for("agent-ui.render.registry");

const InsideMount = createContext(false);
const wrappedComponents = new WeakMap<ComponentType, ComponentType>();

function registry(): Registry {
  const scope = globalThis as { [REGISTRY_KEY]?: Registry };
  scope[REGISTRY_KEY] ??= { mounts: [], host: null, nextId: 1, version: 0, listeners: new Set() };
  return scope[REGISTRY_KEY];
}

function changed() {
  const reg = registry();
  reg.version += 1;
  for (const listener of [...reg.listeners]) listener();
}

function subscribe(listener: () => void) {
  const reg = registry();
  reg.listeners.add(listener);
  return () => reg.listeners.delete(listener);
}

function version() {
  return registry().version;
}

export function activeMount(): MountEntry | null {
  let best: MountEntry | null = null;
  for (const entry of registry().mounts) {
    if (!best || PRIORITY[entry.kind] > PRIORITY[best.kind]) best = entry;
  }
  return best;
}

function places(): PlaceEntry[] {
  const reg = registry();
  reg.places ??= [];
  return reg.places;
}

function placeEntry(name: string): PlaceEntry | undefined {
  let first: PlaceEntry | undefined;
  for (const entry of places()) {
    if (entry.name !== name || !entry.element.isConnected) continue;
    if (!first || first.element.compareDocumentPosition(entry.element) & Node.DOCUMENT_POSITION_PRECEDING) first = entry;
  }
  return first;
}

export function placeFor(name: string): Element | undefined {
  return placeEntry(name)?.element;
}

export function markedSurfaces(): MarkedPlace[] {
  return places()
    .filter((entry) => entry.element.isConnected)
    .sort((a, b) => (a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .map(({ name, element }) => ({ name, element }));
}

export function setMountedHost(host: MountedHost | null) {
  registry().host = host;
  changed();
}

export function subscribeMounts(listener: () => void) {
  return subscribe(listener);
}

export function AgentUIMount({ kind }: { kind: MountKind }) {
  const nested = useContext(InsideMount);
  const [id] = useState(() => registry().nextId++);
  useSyncExternalStore(subscribe, version, version);

  useLayoutEffect(() => {
    if (nested) return;
    const reg = registry();
    reg.mounts.push({ id, kind });
    changed();
    return () => {
      reg.mounts = reg.mounts.filter((entry) => entry.id !== id);
      changed();
    };
  }, [id, kind, nested]);

  const reg = registry();
  if (nested || !reg.host || activeMount()?.id !== id) return null;
  return createElement(reg.host.Surfaces);
}

export function __agentUIWithMount(node: ReactNode, kind: MountKind = "routes"): ReactNode {
  const content = kind === "routes" ? createElement(InsideMount.Provider, { value: true }, node) : node;
  return createElement(Fragment, null, content, createElement(AgentUIMount, { kind }));
}

export function __agentUIMountElement(kind: MountKind = "render"): ReactNode {
  return createElement(AgentUIMount, { kind });
}

function withMountComponent(component: ComponentType): ComponentType {
  const known = wrappedComponents.get(component);
  if (known) return known;
  const Wrapped = (props: object) => __agentUIWithMount(createElement(component, props));
  Wrapped.displayName = `AgentUIRoute(${component.displayName ?? component.name ?? "Route"})`;
  wrappedComponents.set(component, Wrapped);
  return Wrapped;
}

function wrapLazyResult(result: unknown): unknown {
  if (!result || typeof result !== "object") return result;
  const route = result as RouteLike;
  if (route.Component) return { ...route, Component: withMountComponent(route.Component) };
  if (route.element !== undefined) return { ...route, element: __agentUIWithMount(route.element) };
  return result;
}

function wrapRoute(route: RouteLike, Outlet: ComponentType | undefined): RouteLike {
  const next: RouteLike = { ...route };
  if (route.Component) {
    next.Component = withMountComponent(route.Component);
  } else if (route.element !== undefined) {
    next.element = __agentUIWithMount(route.element);
  } else if (typeof route.lazy === "function") {
    const lazy = route.lazy as () => Promise<unknown>;
    next.lazy = async () => wrapLazyResult(await lazy());
  } else if (Outlet) {
    next.Component = withMountComponent(Outlet);
  }

  if (route.ErrorBoundary) {
    next.ErrorBoundary = withMountComponent(route.ErrorBoundary);
  } else if (route.errorElement !== undefined) {
    next.errorElement = __agentUIWithMount(route.errorElement);
  }
  return next;
}

export function __agentUIRoutes<T>(routes: T, Outlet?: ComponentType): T {
  if (!Array.isArray(routes)) return routes;
  return routes.map((route) => (route && typeof route === "object" ? wrapRoute(route as RouteLike, Outlet) : route)) as T;
}

type SurfaceProps = Record<string, unknown> & { __as?: string; children?: ReactNode };

function assignRef<T>(ref: ForwardedRef<T>, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

function SurfaceMount({ __as = "div", children: _children, ...props }: SurfaceProps, ref: ForwardedRef<Element>) {
  const name = String(props[SURFACE_ATTRIBUTE] ?? "").trim();
  const [id] = useState(() => registry().nextId++);
  const element = useRef<Element | null>(null);
  useSyncExternalStore(subscribe, version, version);

  const setElement = useCallback(
    (node: Element | null) => {
      element.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  useLayoutEffect(() => {
    const node = element.current;
    if (!name || !node) return;
    places().push({ id, name, element: node });
    changed();
    return () => {
      const reg = registry();
      reg.places = places().filter((entry) => entry.id !== id);
      changed();
    };
  }, [id, name]);

  const reg = registry();
  const Place = reg.host?.Place;
  const content = Place && name && placeEntry(name)?.id === id ? createElement(Place, { name }) : null;
  return createElement(__as, { ...props, ref: setElement }, content);
}

export const __AgentUISurface = forwardRef(SurfaceMount);
