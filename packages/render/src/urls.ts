import { createElement, isValidElement, version, type FunctionComponent, type ReactElement, type ReactNode } from "react";

export interface GuardOptions {
  network(): boolean;
  isWrapper(type: unknown): boolean;
  report(message: string): void;
  origin?: string;
}

export interface ViewGuard {
  node(value: ReactNode): ReactNode;
  component<P extends object>(type: FunctionComponent<P>): FunctionComponent<P>;
}

type Props = Record<string, unknown>;
type AnyFunction = (...args: unknown[]) => unknown;

const URL_ATTRIBUTES = new Set([
  "src",
  "srcset",
  "href",
  "xlinkhref",
  "poster",
  "action",
  "formaction",
  "background",
  "ping",
  "imagesrcset",
  "codebase",
  "archive",
  "longdesc",
  "lowsrc",
  "dynsrc",
  "manifest",
  "icon",
]);
const OBJECT_DATA = new Set(["object"]);
const RAW_HTML = new Set(["dangerouslysetinnerhtml", "srcdoc"]);
const URL_PROP = /(?:src|srcset|href|url|uri|poster|action)$/i;
const NETWORK_SCHEME = /^\s*(?:(?:https?|wss?|ftp):|\/\/)/i;
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi;
const CSS_IMPORT = /@import\s+(?:"([^"]*)"|'([^']*)')/gi;
const IMAGE_SET = /image-set\(([^)]*)\)/gi;
const QUOTED = /"([^"]*)"|'([^']*)'/g;
const META_URL = /url\s*=\s*['"]?([^'";\s]+)/i;
const SKIPPED = new Set(["children", "key", "ref"]);
const MAX_DEPTH = 6;
const SHOWN_VALUE = 80;
const REACT_18 = version.startsWith("18.");

function srcsetUrls(value: string): string[] {
  const urls: string[] = [];
  let index = 0;
  while (index < value.length) {
    while (index < value.length && /[\s,]/.test(value[index])) index += 1;
    const start = index;
    while (index < value.length && !/\s/.test(value[index])) index += 1;
    let url = value.slice(start, index);
    if (url.endsWith(",")) url = url.replace(/,+$/, "");
    else while (index < value.length && value[index] !== ",") index += 1;
    if (url) urls.push(url);
  }
  return urls;
}

function cssUrls(text: string): string[] {
  const urls: string[] = [];
  for (const match of text.matchAll(CSS_URL)) urls.push(match[1] ?? match[2] ?? match[3] ?? "");
  for (const match of text.matchAll(CSS_IMPORT)) urls.push(match[1] ?? match[2] ?? "");
  for (const match of text.matchAll(IMAGE_SET)) for (const quoted of match[1].matchAll(QUOTED)) urls.push(quoted[1] ?? quoted[2] ?? "");
  return urls;
}

function shown(value: string) {
  const text = value.trim();
  return JSON.stringify(text.length > SHOWN_VALUE ? `${text.slice(0, SHOWN_VALUE)}…` : text);
}

function elementName(type: unknown) {
  if (typeof type === "string") return type;
  const named = type as { displayName?: string; name?: string };
  return named.displayName ?? named.name ?? "Component";
}

export function createViewGuard(options: GuardOptions): ViewGuard {
  const origin = options.origin ?? globalThis.location?.origin ?? "";
  const types = new WeakMap<object, FunctionComponent<object>>();
  const functions = new WeakMap<AnyFunction, AnyFunction>();

  const allowed = (raw: string) => {
    const text = raw.trim();
    if (!text) return true;
    let url: URL;
    try {
      url = new URL(text, globalThis.location?.href ?? origin);
    } catch {
      return false;
    }
    if (url.protocol === "javascript:" || url.protocol === "vbscript:") return false;
    if (url.protocol === "data:") return true;
    if (options.network()) return true;
    if (url.protocol === "blob:") return url.origin === origin;
    return (url.protocol === "http:" || url.protocol === "https:") && url.origin === origin;
  };

  const firstBad = (urls: string[]) => urls.find((url) => !allowed(url));

  const dropped = (where: string, value: string) =>
    options.report(
      `${where}=${shown(value)} was dropped: a rendered view may load only from the app's own origin (${origin}), data: and blob: URLs. The app owner can allow the network with agentUI({ powers: { network: "allow" } }).`,
    );

  const cleanStyle = (tag: string, key: string, style: Props): Props => {
    let next: Props | null = null;
    for (const [name, value] of Object.entries(style)) {
      if (typeof value !== "string") continue;
      const bad = firstBad(cssUrls(value));
      if (bad === undefined) continue;
      next ??= { ...style };
      delete next[name];
      dropped(`<${tag} ${key}.${name}>`, bad);
    }
    return next ?? style;
  };

  const cleanValue = (tag: string, path: string, key: string, value: unknown, depth: number): unknown => {
    if (typeof value === "string") {
      const urls = /url\(|image-set\(|@import/i.test(value) ? cssUrls(value) : URL_PROP.test(key) || NETWORK_SCHEME.test(value) ? [value] : [];
      const bad = firstBad(urls);
      if (bad === undefined) return value;
      dropped(`<${tag} ${path}>`, bad);
      return undefined;
    }
    if (depth >= MAX_DEPTH || !value || typeof value !== "object" || isValidElement(value)) return value;
    if (Array.isArray(value)) {
      let changed = false;
      const next = value.map((item, index) => {
        const cleaned = isValidElement(item) ? item : cleanValue(tag, `${path}[${index}]`, key, item, depth + 1);
        if (cleaned !== item) changed = true;
        return cleaned;
      });
      return changed ? next.filter((item) => item !== undefined) : value;
    }
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) return value;
    let next: Props | null = null;
    for (const [name, item] of Object.entries(value as Props)) {
      const cleaned = cleanValue(tag, `${path}.${name}`, name, item, depth + 1);
      if (cleaned === item) continue;
      next ??= { ...(value as Props) };
      if (cleaned === undefined) delete next[name];
      else next[name] = cleaned;
    }
    return next ?? value;
  };

  const cleanIntrinsic = (tag: string, props: Props): Props => {
    let next: Props | null = null;
    const drop = (key: string) => {
      next ??= { ...props };
      delete next[key];
    };
    for (const [key, value] of Object.entries(props)) {
      const lower = key.toLowerCase();
      if (SKIPPED.has(lower)) continue;
      if (RAW_HTML.has(lower)) {
        drop(key);
        options.report(`<${tag} ${key}> was dropped: a rendered view can't set raw HTML; write the elements instead.`);
        continue;
      }
      if (lower === "style" && value && typeof value === "object") {
        const style = cleanStyle(tag, key, value as Props);
        if (style !== value) (next ??= { ...props })[key] = style;
        continue;
      }
      if (typeof value !== "string") continue;
      let urls: string[] = [];
      if (URL_ATTRIBUTES.has(lower) || (lower === "data" && OBJECT_DATA.has(tag))) urls = lower.endsWith("srcset") ? srcsetUrls(value) : [value];
      else if (lower === "content" && tag === "meta") urls = [META_URL.exec(value)?.[1] ?? ""];
      const bad = firstBad(urls);
      if (bad === undefined) continue;
      drop(key);
      dropped(`<${tag} ${key}>`, bad);
    }
    if (tag === "style") {
      const text = [props.children].flat().filter((child) => typeof child === "string").join("");
      const bad = firstBad(cssUrls(text));
      if (bad !== undefined) {
        (next ??= { ...props }).children = undefined;
        dropped(`<style> url`, bad);
      }
    }
    return next ?? props;
  };

  const cleanComponent = (name: string, props: Props): Props => {
    let next: Props | null = null;
    for (const [key, value] of Object.entries(props)) {
      if (SKIPPED.has(key) || typeof value === "function") continue;
      if (RAW_HTML.has(key.toLowerCase())) {
        (next ??= { ...props })[key] = undefined;
        options.report(`<${name} ${key}> was dropped: a rendered view can't set raw HTML; write the elements instead.`);
        continue;
      }
      const cleaned = cleanValue(name, key, key, value, 0);
      if (cleaned === value) continue;
      next ??= { ...props };
      if (cleaned === undefined) delete next[key];
      else next[key] = cleaned;
    }
    return next ?? props;
  };

  const guardFunction = (fn: AnyFunction): AnyFunction => {
    let guarded = functions.get(fn);
    if (!guarded) {
      guarded = function (this: unknown, ...args: unknown[]) {
        const result = fn.apply(this, args);
        return isValidElement(result) || Array.isArray(result) ? node(result as ReactNode) : result;
      };
      functions.set(fn, guarded);
    }
    return guarded;
  };

  const walkProps = (props: Props, wrapper: boolean): Props => {
    let next: Props | null = null;
    for (const [key, value] of Object.entries(props)) {
      let cleaned = value;
      if (isValidElement(value) || Array.isArray(value)) cleaned = node(value as ReactNode);
      else if (wrapper && typeof value === "function") cleaned = guardFunction(value as AnyFunction);
      if (cleaned === value) continue;
      (next ??= { ...props })[key] = cleaned;
    }
    return next ?? props;
  };

  const refOf = (element: ReactElement) => {
    const ref = (element as unknown as { ref?: unknown }).ref;
    return REACT_18 && ref != null ? { ref } : {};
  };

  const element = (value: ReactElement): ReactElement => {
    const { type } = value;
    const props = value.props as Props;
    let nextType: unknown = type;
    let nextProps = props;
    if (typeof type === "string") {
      nextProps = walkProps(cleanIntrinsic(type, props), false);
    } else if (typeof type === "function" && options.isWrapper(type)) {
      nextProps = walkProps(cleanComponent(elementName(type), props), true);
    } else if (typeof type === "function") {
      nextType = component(type as FunctionComponent<object>);
    } else {
      nextProps = walkProps(props, false);
    }
    if (nextType === type && nextProps === props) return value;
    const { children, ...rest } = nextProps;
    const config: Props = { ...rest, ...(value.key !== null ? { key: value.key } : {}), ...refOf(value) };
    if (children === undefined) return createElement(nextType as string, config);
    return createElement(nextType as string, config, ...(Array.isArray(children) ? children : [children]));
  };

  function node(value: ReactNode): ReactNode {
    if (Array.isArray(value)) {
      let changed = false;
      const next = value.map((item) => {
        const guarded = node(item);
        if (guarded !== item) changed = true;
        return guarded;
      });
      return changed ? next : value;
    }
    return isValidElement(value) ? element(value) : value;
  }

  function component<P extends object>(type: FunctionComponent<P>): FunctionComponent<P> {
    const known = types.get(type);
    if (known) return known as FunctionComponent<P>;
    const Guarded: FunctionComponent<P> = (props) => node(type(props) as ReactNode) as ReturnType<FunctionComponent<P>>;
    Guarded.displayName = elementName(type);
    types.set(type, Guarded as FunctionComponent<object>);
    types.set(Guarded, Guarded as FunctionComponent<object>);
    return Guarded;
  }

  return { node, component };
}
