import ts from "typescript";
import { propertyOf, stringOf, unwrap, type ProjectContext, type Target } from "./context.ts";
import { tanstackIdToPath } from "./paths.ts";
import type { RouterKind, SourceLocation, UnreadRoute } from "./types.ts";

export type RouteContent =
  | { kind: "element"; scope: ts.Expression; fn?: ts.SignatureDeclaration }
  | { kind: "component"; target: Target };

export interface RouteNode {
  router: RouterKind;
  segment?: string;
  fullPath?: string;
  index?: boolean;
  pathless?: boolean;
  id?: string;
  content?: RouteContent;
  lazy?: boolean;
  children: RouteNode[];
  loc: SourceLocation;
}

export interface RouteReading {
  roots: RouteNode[];
  routesElements: ts.JsxElement[];
  hash: boolean;
  unread: UnreadRoute[];
}

interface TanstackDef {
  node: ts.CallExpression;
  kind: "root" | "code" | "file";
  id?: string;
  path?: string;
  opts?: ts.ObjectLiteralExpression;
  parentExpr?: ts.Expression;
  component?: Target;
  lazy?: boolean;
}

interface TanstackLazyPart {
  id?: string;
  component?: Target;
}

const CREATE_ROUTER = new Set(["createBrowserRouter", "createHashRouter", "createMemoryRouter", "useRoutes"]);
const HASH_ROUTER = "createHashRouter";
const ROUTES_FROM_ELEMENTS = new Set(["createRoutesFromElements", "createRoutesFromChildren"]);
const TANSTACK_ROOT = new Set(["createRootRoute", "createRootRouteWithContext"]);
const TANSTACK_FILE = new Set(["createFileRoute"]);
const TANSTACK_LAZY = new Set(["createLazyFileRoute", "createLazyRoute"]);

function enclosingFunction(node: ts.Node): ts.SignatureDeclaration | undefined {
  let current = node.parent;
  while (current) {
    if (ts.isFunctionDeclaration(current) || ts.isArrowFunction(current) || ts.isFunctionExpression(current)) return current;
    current = current.parent;
  }

  return undefined;
}

function staticString(ctx: ProjectContext, raw: ts.Expression | undefined, depth = 0): string | undefined {
  if (!raw || depth > 5) return undefined;

  const expr = unwrap(raw);
  const literal = stringOf(expr);
  if (literal !== undefined) return literal;

  if (ts.isTemplateExpression(expr)) {
    let out = expr.head.text;
    for (const span of expr.templateSpans) {
      const part = staticString(ctx, span.expression, depth + 1);
      if (part === undefined) return undefined;
      out += part + span.literal.text;
    }

    return out;
  }

  if (ts.isIdentifier(expr) || ts.isPropertyAccessExpression(expr)) {
    const decl = ctx.declarationOf(ts.isPropertyAccessExpression(expr) ? expr.name : expr);
    if (decl && (ts.isVariableDeclaration(decl) || ts.isPropertyAssignment(decl))) {
      return staticString(ctx, decl.initializer, depth + 1);
    }
  }

  return undefined;
}

export { staticString, enclosingFunction };

function isTrue(expr: ts.Expression | undefined): boolean {
  return !!expr && unwrap(expr).kind === ts.SyntaxKind.TrueKeyword;
}

function tagName(node: ts.JsxElement | ts.JsxSelfClosingElement): string {
  return (ts.isJsxElement(node) ? node.openingElement : node).tagName.getText();
}

function jsxAttr(node: ts.JsxElement | ts.JsxSelfClosingElement, name: string): ts.JsxAttribute | undefined {
  const opening = ts.isJsxElement(node) ? node.openingElement : node;

  return opening.attributes.properties.find(
    (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === name,
  );
}

function attrExpression(attr: ts.JsxAttribute | undefined): ts.Expression | undefined {
  if (!attr?.initializer) return undefined;
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer;
  if (ts.isJsxExpression(attr.initializer)) return attr.initializer.expression;

  return undefined;
}

export function createReactRouterReader(ctx: ProjectContext, unread: UnreadRoute[]) {
  function lazyContent(expr: ts.Expression): RouteContent | undefined {
    const inner = unwrap(expr);
    const source = ts.isObjectLiteralExpression(inner) ? propertyOf(inner, "Component") ?? propertyOf(inner, "element") : inner;
    if (!source) return undefined;

    const target = ctx.lazyImport(source, ["Component", "default"]);

    return target ? { kind: "component", target } : undefined;
  }

  function fromObject(obj: ts.ObjectLiteralExpression): RouteNode {
    const node: RouteNode = { router: "react-router", children: [], loc: ctx.loc(obj) };
    const path = propertyOf(obj, "path");

    node.segment = staticString(ctx, path);
    if (path && node.segment === undefined) unread.push({ router: "react-router", reason: `path not static: ${path.getText()}`, loc: ctx.loc(path) });
    if (isTrue(propertyOf(obj, "index"))) node.index = true;
    node.id = staticString(ctx, propertyOf(obj, "id"));

    const element = propertyOf(obj, "element");
    const component = propertyOf(obj, "Component");
    const lazy = propertyOf(obj, "lazy");

    if (element) node.content = { kind: "element", scope: element, fn: enclosingFunction(element) };
    else if (component) {
      const target = ctx.componentFromExpression(component);
      if (target) node.content = { kind: "component", target };
    }

    if (lazy) {
      node.lazy = true;
      node.content ??= lazyContent(lazy);
      if (!node.content) unread.push({ router: "react-router", reason: "lazy route module not found", loc: ctx.loc(lazy) });
    }

    const children = propertyOf(obj, "children");
    if (children) node.children = fromArray(children);
    if (!node.segment && !node.index) node.pathless = true;

    return node;
  }

  function fromArray(raw: ts.Expression, depth = 0): RouteNode[] {
    const expr = unwrap(raw);
    if (depth > 8) return [];

    if (ts.isArrayLiteralExpression(expr)) {
      return expr.elements.flatMap((el) => {
        if (ts.isSpreadElement(el)) return fromArray(el.expression, depth + 1);

        const inner = unwrap(el);
        if (ts.isObjectLiteralExpression(inner)) return [fromObject(inner)];

        if (ts.isIdentifier(inner)) {
          const decl = ctx.declarationOf(inner);
          if (decl && ts.isVariableDeclaration(decl) && decl.initializer) {
            const init = unwrap(decl.initializer);
            if (ts.isObjectLiteralExpression(init)) return [fromObject(init)];
          }
        }

        unread.push({ router: "react-router", reason: `route entry not static: ${el.getText().slice(0, 60)}`, loc: ctx.loc(el) });

        return [];
      });
    }

    if (ts.isIdentifier(expr) || ts.isPropertyAccessExpression(expr)) {
      const decl = ctx.declarationOf(ts.isPropertyAccessExpression(expr) ? expr.name : expr);
      if (decl && (ts.isVariableDeclaration(decl) || ts.isPropertyAssignment(decl)) && decl.initializer) {
        return fromArray(decl.initializer, depth + 1);
      }
    }

    if (ts.isCallExpression(expr)) {
      const name = ctx.calleeName(expr);
      if (name && ROUTES_FROM_ELEMENTS.has(name) && expr.arguments[0]) return fromJsxChildren(expr.arguments[0]);
    }

    if (ts.isJsxElement(expr) || ts.isJsxSelfClosingElement(expr) || ts.isJsxFragment(expr)) return fromJsxChildren(expr);

    unread.push({ router: "react-router", reason: `routes not static: ${expr.getText().slice(0, 60)}`, loc: ctx.loc(expr) });

    return [];
  }

  function fromRouteJsx(el: ts.JsxElement | ts.JsxSelfClosingElement): RouteNode {
    const node: RouteNode = { router: "react-router", children: [], loc: ctx.loc(el) };
    const path = jsxAttr(el, "path");
    const index = jsxAttr(el, "index");

    node.segment = staticString(ctx, attrExpression(path));
    if (path && node.segment === undefined) unread.push({ router: "react-router", reason: "path not static", loc: ctx.loc(path) });
    if (index && (!index.initializer || isTrue(attrExpression(index)))) node.index = true;

    const element = attrExpression(jsxAttr(el, "element"));
    const component = attrExpression(jsxAttr(el, "Component"));
    const lazy = attrExpression(jsxAttr(el, "lazy"));

    if (element) node.content = { kind: "element", scope: element, fn: enclosingFunction(element) };
    else if (component) {
      const target = ctx.componentFromExpression(component);
      if (target) node.content = { kind: "component", target };
    }

    if (lazy) {
      node.lazy = true;
      node.content ??= lazyContent(lazy);
    }

    if (ts.isJsxElement(el)) node.children = childRoutes(el.children);
    if (!node.segment && !node.index) node.pathless = true;

    return node;
  }

  function fromJsxChildren(raw: ts.Node): RouteNode[] {
    const expr = ts.isExpression(raw) ? unwrap(raw) : raw;

    if (ts.isJsxSelfClosingElement(expr)) return tagName(expr) === "Route" ? [fromRouteJsx(expr)] : [];
    if (ts.isJsxElement(expr) && tagName(expr) === "Route") return [fromRouteJsx(expr)];

    return ts.isJsxElement(expr) || ts.isJsxFragment(expr) ? childRoutes(expr.children) : [];
  }

  function childRoutes(children: ts.NodeArray<ts.JsxChild>): RouteNode[] {
    return children.flatMap((child) => {
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
        if (tagName(child) === "Route") return [fromRouteJsx(child)];
        if (ts.isJsxElement(child)) return fromJsxChildren(child);
      }
      if (ts.isJsxFragment(child)) return fromJsxChildren(child);
      if (ts.isJsxExpression(child) && child.expression) {
        const inner = unwrap(child.expression);
        if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) return fromJsxChildren(inner);
      }

      return [];
    });
  }

  function read(): Pick<RouteReading, "roots" | "routesElements" | "hash"> {
    const roots: RouteNode[] = [];
    const routesElements: ts.JsxElement[] = [];
    let hash = false;

    for (const sf of ctx.projectFiles()) {
      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node)) {
          const name = ctx.calleeName(node);
          if (name && CREATE_ROUTER.has(name) && node.arguments[0]) roots.push(...fromArray(node.arguments[0]));
          if (name === HASH_ROUTER) hash = true;
        }

        if (ts.isJsxElement(node) && tagName(node) === "Routes") routesElements.push(node);
        if ((ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) && tagName(node) === "HashRouter") hash = true;
        ts.forEachChild(node, visit);
      };
      visit(sf);
    }

    return { roots, routesElements, hash };
  }

  return { read, fromJsxChildren };
}

export function readTanstackRouter(ctx: ProjectContext, unread: UnreadRoute[]): RouteNode[] {
  const defs = new Map<ts.CallExpression, TanstackDef>();
  const lazyParts = new Map<ts.CallExpression, TanstackLazyPart>();
  const updates: { target: ts.Expression; opts: ts.ObjectLiteralExpression }[] = [];
  const lazyLinks: { target: ts.Expression; fn: ts.Expression }[] = [];

  function optsOf(call: ts.CallExpression): ts.ObjectLiteralExpression | undefined {
    const arg = call.arguments[0] ? unwrap(call.arguments[0]) : undefined;

    return arg && ts.isObjectLiteralExpression(arg) ? arg : undefined;
  }

  function componentOf(opts: ts.ObjectLiteralExpression | undefined): Target | undefined {
    const value = opts ? propertyOf(opts, "component") : undefined;

    return value ? ctx.componentFromExpression(value) : undefined;
  }

  function parentExprOf(opts: ts.ObjectLiteralExpression | undefined): ts.Expression | undefined {
    const fn = opts ? propertyOf(opts, "getParentRoute") : undefined;
    const inner = fn ? unwrap(fn) : undefined;
    if (!inner || !(ts.isArrowFunction(inner) || ts.isFunctionExpression(inner))) return undefined;
    if (!ts.isBlock(inner.body)) return inner.body;

    const ret = inner.body.statements.find(ts.isReturnStatement);

    return ret?.expression;
  }

  function classify(call: ts.CallExpression) {
    const inner = unwrap(call.expression);

    if (ts.isCallExpression(inner)) {
      const name = ctx.calleeName(inner);
      const id = staticString(ctx, inner.arguments[0]);
      const opts = optsOf(call);

      if (name && TANSTACK_FILE.has(name)) {
        defs.set(call, { node: call, kind: "file", id, opts, parentExpr: parentExprOf(opts), component: componentOf(opts) });
        return;
      }
      if (name && TANSTACK_LAZY.has(name)) {
        lazyParts.set(call, { id, component: componentOf(opts) });
        return;
      }
      if (name === "createRootRouteWithContext") {
        defs.set(call, { node: call, kind: "root", opts, component: componentOf(opts) });
        return;
      }
    }

    const name = ctx.calleeName(call);
    if (name && TANSTACK_ROOT.has(name) && name !== "createRootRouteWithContext") {
      const opts = optsOf(call);
      defs.set(call, { node: call, kind: "root", opts, component: componentOf(opts) });
      return;
    }

    if (name === "createRoute") {
      const opts = optsOf(call);
      const path = opts ? staticString(ctx, propertyOf(opts, "path")) : undefined;
      const id = opts ? staticString(ctx, propertyOf(opts, "id")) : undefined;
      defs.set(call, { node: call, kind: "code", path, id, opts, parentExpr: parentExprOf(opts), component: componentOf(opts) });
      return;
    }

    if (ts.isPropertyAccessExpression(inner) && (name === "update" || name === "lazy")) {
      const arg = call.arguments[0];
      if (!arg) return;
      if (name === "update" && ts.isObjectLiteralExpression(unwrap(arg))) {
        updates.push({ target: inner.expression, opts: unwrap(arg) as ts.ObjectLiteralExpression });
      }
      if (name === "lazy") lazyLinks.push({ target: inner.expression, fn: arg });
    }
  }

  for (const sf of ctx.projectFiles()) {
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node)) classify(node);
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }

  function defOf(raw: ts.Expression | undefined, depth = 0): TanstackDef | undefined {
    if (!raw || depth > 8) return undefined;

    const expr = unwrap(raw);
    if (ts.isCallExpression(expr)) {
      const own = defs.get(expr);
      if (own) return own;

      const callee = unwrap(expr.expression);
      if (ts.isPropertyAccessExpression(callee)) return defOf(callee.expression, depth + 1);

      return undefined;
    }

    if (ts.isIdentifier(expr) || ts.isPropertyAccessExpression(expr)) {
      const decl = ctx.declarationOf(ts.isPropertyAccessExpression(expr) ? expr.name : expr);
      if (decl && ts.isVariableDeclaration(decl) && decl.initializer) return defOf(decl.initializer, depth + 1);
    }

    return undefined;
  }

  function lazyPartOf(raw: ts.Expression | undefined): TanstackLazyPart | undefined {
    if (!raw) return undefined;

    const expr = unwrap(raw);
    if (ts.isCallExpression(expr)) return lazyParts.get(expr);

    return undefined;
  }

  for (const { target, opts } of updates) {
    const def = defOf(target);
    if (!def) continue;

    def.parentExpr ??= parentExprOf(opts);
    if (def.kind !== "file") {
      def.path ??= staticString(ctx, propertyOf(opts, "path"));
      def.id ??= staticString(ctx, propertyOf(opts, "id"));
    }
  }

  for (const { target, fn } of lazyLinks) {
    const def = defOf(target);
    if (!def) continue;

    def.lazy = true;

    let call: ts.CallExpression | undefined;
    const findImport = (n: ts.Node) => {
      if (call) return;
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) call = n;
      else ts.forEachChild(n, findImport);
    };
    findImport(fn);

    const specifier = call ? stringOf(call.arguments[0]) : undefined;
    const decl = specifier ? ctx.moduleExport(specifier, fn.getSourceFile().fileName, "Route") : undefined;
    const part = decl && ts.isVariableDeclaration(decl) ? lazyPartOf(decl.initializer) : undefined;

    if (part?.component) def.component ??= part.component;
    else if (!def.component) unread.push({ router: "tanstack-router", reason: "lazy route module not found", loc: ctx.loc(fn) });
  }

  for (const part of lazyParts.values()) {
    if (!part.id) continue;

    for (const def of defs.values()) {
      const defId = def.kind === "file" ? def.id : def.id ?? def.path;
      if (defId !== part.id) continue;

      def.lazy = true;
      def.component ??= part.component;
    }
  }

  const all = [...defs.values()];
  if (all.length === 0) return [];

  const root = all.find((d) => d.kind === "root");
  const fileDefs = all.filter((d) => d.kind === "file" && d.id);
  const parents = new Map<TanstackDef, TanstackDef | undefined>();

  for (const def of all) {
    if (def.kind === "root") continue;

    let parent = defOf(def.parentExpr);
    if (!parent && def.kind === "file") {
      parent = fileDefs
        .filter((other) => other !== def && other.id !== "/" && def.id!.startsWith(other.id!.replace(/\/$/, "") + "/"))
        .sort((a, b) => b.id!.length - a.id!.length)[0];
    }
    if (!parent && def.parentExpr) {
      unread.push({ router: "tanstack-router", reason: `parent route not found: ${def.parentExpr.getText()}`, loc: ctx.loc(def.node) });
    }

    parents.set(def, parent ?? root);
  }

  const nodes = new Map<TanstackDef, RouteNode>();

  function fullPathOf(def: TanstackDef, depth = 0): { path: string; index: boolean } {
    if (def.kind === "root" || depth > 32) return { path: "/", index: false };
    if (def.kind === "file") return tanstackIdToPath(def.id ?? "/");

    const parent = parents.get(def);
    const parentPath = parent ? fullPathOf(parent, depth + 1).path : "/";
    const segment = def.path ?? "";
    const joined = ("/" + parentPath + "/" + segment.replace(/^\//, "")).replace(/\/+/g, "/").replace(/(.)\/$/, "$1");

    return { path: joined, index: def.path === "/" || def.path === "" };
  }

  function nodeOf(def: TanstackDef): RouteNode {
    const existing = nodes.get(def);
    if (existing) return existing;

    const { path, index } = fullPathOf(def);
    const node: RouteNode = {
      router: "tanstack-router",
      fullPath: path,
      children: [],
      loc: ctx.loc(def.node),
      id: def.kind === "root" ? "__root__" : def.kind === "file" ? def.id : def.id ?? undefined,
    };

    if (index) node.index = true;
    if (def.lazy) node.lazy = true;
    if (def.kind === "code" && !def.path && def.id) node.pathless = true;
    if (def.kind === "file" && def.id && /\/_[^/]*$/.test(def.id)) node.pathless = true;
    if (def.component) node.content = { kind: "component", target: def.component };

    nodes.set(def, node);

    return node;
  }

  const roots: RouteNode[] = [];
  for (const def of all) {
    const node = nodeOf(def);
    const parent = parents.get(def);

    if (parent) nodeOf(parent).children.push(node);
    else roots.push(node);
  }

  return roots;
}

const ADMIN_MODULE = /^(react-admin|ra-core|ra-ui-materialui|@react-admin\/[\w-]+)$/;
const ADMIN_TAGS = new Set(["Admin", "CoreAdmin"]);
const RESOURCE_VIEWS = [
  { prop: "list", segment: "" },
  { prop: "create", segment: "create" },
  { prop: "edit", segment: ":id" },
  { prop: "show", segment: ":id/show" },
] as const;
const PATH_ROUTERS = new Set(["BrowserRouter", "MemoryRouter", "Router", "RouterProvider", "StaticRouter"]);

type JsxTagged = ts.JsxElement | ts.JsxSelfClosingElement;

function importedName(sf: ts.SourceFile, local: string): { module: string; name: string } | undefined {
  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause) continue;
    const module = stringOf(statement.moduleSpecifier);
    const bindings = statement.importClause.namedBindings;
    if (!module || !bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      if (element.name.text === local) return { module, name: (element.propertyName ?? element.name).text };
    }
  }

  return undefined;
}

function adminTag(el: JsxTagged): string | undefined {
  const tag = tagName(el);
  const from = importedName(el.getSourceFile(), tag);

  return from && ADMIN_MODULE.test(from.module) ? from.name : undefined;
}

function jsxChildrenOf(children: ts.NodeArray<ts.JsxChild>): JsxTagged[] {
  const out: JsxTagged[] = [];
  const add = (node: ts.Node | undefined) => {
    if (!node) return;
    const inner = ts.isExpression(node) ? unwrap(node) : node;
    if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner)) out.push(inner);
    else if (ts.isJsxFragment(inner)) out.push(...jsxChildrenOf(inner.children));
    else if (ts.isJsxExpression(inner)) add(inner.expression);
    else if (ts.isBinaryExpression(inner) && inner.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) add(inner.right);
    else if (ts.isConditionalExpression(inner)) {
      add(inner.whenTrue);
      add(inner.whenFalse);
    }
  };
  for (const child of children) add(child);

  return out;
}

export function readReactAdmin(
  ctx: ProjectContext,
  unread: UnreadRoute[],
  fromJsxChildren: (node: ts.Node) => RouteNode[],
): { roots: RouteNode[]; hash: boolean } {
  const roots: RouteNode[] = [];
  let hash = false;

  function relabel(node: RouteNode): RouteNode {
    node.router = "react-admin";
    node.children.forEach(relabel);

    return node;
  }

  function objectOf(raw: ts.Expression, depth = 0): ts.ObjectLiteralExpression | undefined {
    if (depth > 4) return undefined;
    const expr = unwrap(raw);
    if (ts.isObjectLiteralExpression(expr)) return expr;
    if (!ts.isIdentifier(expr) && !ts.isPropertyAccessExpression(expr)) return undefined;

    const decl = ctx.declarationOf(ts.isPropertyAccessExpression(expr) ? expr.name : expr);
    if (decl && ts.isExportAssignment(decl)) return objectOf(decl.expression, depth + 1);
    if (decl && (ts.isVariableDeclaration(decl) || ts.isPropertyAssignment(decl)) && decl.initializer) return objectOf(decl.initializer, depth + 1);

    return undefined;
  }

  function propsOf(el: JsxTagged): Map<string, ts.Expression | true> {
    const props = new Map<string, ts.Expression | true>();
    const opening = ts.isJsxElement(el) ? el.openingElement : el;
    for (const prop of opening.attributes.properties) {
      if (ts.isJsxSpreadAttribute(prop)) {
        const obj = objectOf(prop.expression);
        if (!obj) {
          unread.push({ router: "react-admin", reason: `props not static: {...${prop.expression.getText().slice(0, 60)}}`, loc: ctx.loc(prop) });
          continue;
        }
        for (const member of obj.properties) {
          if (ts.isPropertyAssignment(member) && !ts.isComputedPropertyName(member.name)) props.set(member.name.getText(), member.initializer);
          if (ts.isShorthandPropertyAssignment(member)) props.set(member.name.text, member.name);
        }
        continue;
      }
      const name = prop.name.getText();
      if (!prop.initializer) props.set(name, true);
      else {
        const value = attrExpression(prop);
        if (value) props.set(name, value);
      }
    }

    return props;
  }

  function aliased(raw: ts.Expression): ts.Expression {
    let expr = unwrap(raw);
    for (let depth = 0; depth < 4 && ts.isIdentifier(expr); depth++) {
      const decl = ctx.declarationOf(expr);
      if (!decl || !ts.isVariableDeclaration(decl) || !decl.initializer) break;
      const next = unwrap(decl.initializer);
      if (!ts.isIdentifier(next) && !ts.isPropertyAccessExpression(next)) break;
      expr = next;
    }

    return expr;
  }

  function contentOf(value: ts.Expression | true | undefined): RouteContent | undefined {
    if (!value || value === true) return undefined;
    const inner = aliased(value);
    if (inner.kind === ts.SyntaxKind.FalseKeyword || inner.kind === ts.SyntaxKind.NullKeyword) return undefined;
    if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) {
      return { kind: "element", scope: inner, fn: enclosingFunction(inner) };
    }
    const target = ctx.componentFromExpression(inner);

    return target ? { kind: "component", target } : undefined;
  }

  function route(segment: string | undefined, content: RouteContent | undefined, loc: ts.Node, index = false): RouteNode {
    return {
      router: "react-admin",
      ...(segment ? { segment } : {}),
      ...(index ? { index } : {}),
      ...(content ? { content } : {}),
      children: [],
      loc: ctx.loc(loc),
    };
  }

  function resource(el: JsxTagged): RouteNode[] {
    const props = propsOf(el);
    const nameValue = props.get("name");
    const name = nameValue && nameValue !== true ? staticString(ctx, nameValue) : undefined;
    if (!name) {
      unread.push({ router: "react-admin", reason: "Resource name not static", loc: ctx.loc(el) });
      return [];
    }

    const nodes: RouteNode[] = [];
    for (const view of RESOURCE_VIEWS) {
      const content = contentOf(props.get(view.prop));
      if (content) nodes.push(route(view.segment ? `${name}/${view.segment}` : name, content, el));
    }
    if (ts.isJsxElement(el)) {
      for (const child of el.children.flatMap((c) => fromJsxChildren(c))) {
        child.segment = child.index ? name : `${name}/${child.segment ?? ""}`;
        delete child.index;
        delete child.pathless;
        nodes.push(relabel(child));
      }
    }

    return nodes;
  }

  function insidePathRouter(el: ts.Node): boolean {
    for (let current = el.parent; current; current = current.parent) {
      if ((ts.isJsxElement(current) || ts.isJsxSelfClosingElement(current)) && PATH_ROUTERS.has(tagName(current))) return true;
    }

    return false;
  }

  function admin(el: ts.JsxElement) {
    const props = propsOf(el);
    const inLayout: RouteNode[] = [];
    const outside: RouteNode[] = [];

    const dashboard = contentOf(props.get("dashboard"));
    if (dashboard) inLayout.push(route(undefined, dashboard, el, true));

    for (const child of jsxChildrenOf(el.children)) {
      const kind = adminTag(child) ?? tagName(child);
      if (kind === "Resource") inLayout.push(...resource(child));
      else if (kind === "CustomRoutes") {
        const routes = fromJsxChildren(child).map(relabel);
        (propsOf(child).has("noLayout") ? outside : inLayout).push(...routes);
      }
    }

    const login = props.get("loginPage");
    const loginContent = contentOf(login);
    if (loginContent) outside.push(route("login", loginContent, el));

    const layout = contentOf(props.get("layout"));
    if (layout) {
      const shell = route(undefined, layout, el);
      shell.pathless = true;
      shell.children = inLayout;
      roots.push(...outside, shell);
    } else roots.push(...outside, ...inLayout);

    if (!insidePathRouter(el) && !props.has("routerProvider")) hash = true;
  }

  for (const sf of ctx.projectFiles()) {
    const visit = (node: ts.Node) => {
      if (ts.isJsxElement(node) && ADMIN_TAGS.has(adminTag(node) ?? "")) admin(node);
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }

  return { roots, hash };
}
