import type { RouteParam, RouterKind } from "./types.ts";

interface PatternTarget {
  id: string;
  path: string;
  layout?: boolean;
}

const LINK_WILDCARD = "\u0000";

export function normalizePath(path: string): string {
  const joined = ("/" + path).replace(/\/+/g, "/");
  if (joined.length > 1 && joined.endsWith("/")) return joined.slice(0, -1);

  return joined;
}

export function joinPath(parent: string, segment: string | undefined): string {
  if (!segment) return normalizePath(parent);
  if (segment.startsWith("/")) return normalizePath(segment);

  return normalizePath(`${parent}/${segment}`);
}

export function stripSplat(path: string): string {
  return normalizePath(path.replace(/\/(\*|\$)$/, ""));
}

export function paramsOf(path: string, router: RouterKind): RouteParam[] {
  const params: RouteParam[] = [];

  for (const segment of path.split("/").filter(Boolean)) {
    if (router !== "tanstack-router") {
      if (segment === "*") params.push({ name: "*", splat: true });
      else if (segment.startsWith(":")) {
        const optional = segment.endsWith("?");
        params.push({ name: segment.slice(1).replace(/\?$/, ""), ...(optional ? { optional } : {}) });
      }
      continue;
    }

    if (segment === "$") {
      params.push({ name: "_splat", splat: true });
      continue;
    }

    const optional = /\{-\$([\w]+)\}/.exec(segment);
    if (optional) {
      params.push({ name: optional[1]!, optional: true });
      continue;
    }

    const braced = /\{\$([\w]+)\}/.exec(segment);
    if (braced) {
      params.push({ name: braced[1]! });
      continue;
    }

    if (segment.startsWith("$")) params.push({ name: segment.slice(1) });
  }

  return params;
}

export function tanstackIdToPath(id: string): { path: string; index: boolean } {
  const index = id.endsWith("/");
  const kept = id
    .split("/")
    .filter(Boolean)
    .filter((s) => !s.startsWith("_") && !/^\(.*\)$/.test(s))
    .map((s) => s.replace(/_$/, ""));

  return { path: normalizePath(kept.join("/")), index };
}

function isParamSegment(segment: string): boolean {
  return segment.startsWith(":") || segment.startsWith("$") || segment.startsWith("{");
}

function isSplat(segment: string): boolean {
  return segment === "*" || segment === "$";
}

function isOptional(segment: string): boolean {
  return segment.endsWith("?") || segment.startsWith("{-");
}

function linkSegments(to: string): string[] {
  const clean = to.replace(/\$\{[^}]*\}/g, LINK_WILDCARD).replace(/[?#].*$/, "");

  return clean.split("/").filter(Boolean);
}

function score(pattern: string[], link: string[]): number | undefined {
  if (pattern.length === 0) return link.length === 0 ? 1 : undefined;

  const [head, ...rest] = pattern;
  if (isSplat(head!)) return 0.5;

  const skip = isOptional(head!) ? score(rest, link) : undefined;
  if (link.length === 0) return skip;

  const [first, ...linkRest] = link;
  const linkIsWild = first!.includes(LINK_WILDCARD) || isParamSegment(first!);
  const headClean = head!.replace(/\?$/, "");

  let here: number | undefined;
  if (isParamSegment(head!)) here = 2;
  else if (headClean === first) here = 3;
  else if (linkIsWild) here = 1;

  const next = here === undefined ? undefined : score(rest, linkRest);
  const taken = here !== undefined && next !== undefined ? here + next : undefined;

  if (taken === undefined) return skip;
  if (skip === undefined) return taken;

  return Math.max(taken, skip);
}

export function resolveRelative(from: string, to: string): string {
  if (to.startsWith("/")) return to;

  const base = stripSplat(from).split("/").filter(Boolean);
  for (const part of to.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") base.pop();
    else base.push(part);
  }

  return normalizePath(base.join("/"));
}

export function isAppLink(to: string): boolean {
  return !/^[a-z][a-z0-9+.-]*:/i.test(to) && !to.startsWith("#") && !to.startsWith("//");
}

export function matchTarget<T extends PatternTarget>(targets: T[], to: string): T | undefined {
  const link = linkSegments(to);
  let best: { target: T; score: number } | undefined;

  for (const target of targets) {
    const value = score(target.path.split("/").filter(Boolean), link);
    if (value === undefined) continue;

    const adjusted = target.layout ? value - 0.25 : value;
    if (!best || adjusted > best.score) best = { target, score: adjusted };
  }

  return best?.target;
}
