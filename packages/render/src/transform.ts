import { fileURLToPath } from "node:url";
import MagicString from "magic-string";
import ts from "typescript";
import type { Plugin } from "vite";

export type MountStrategy = "routes" | "render" | "render-wrap";

export interface MountOptions {
  strategies?: MountStrategy[];
}

export interface MountTransformResult {
  code: string;
  map: ReturnType<MagicString["generateMap"]>;
  placed: string[];
}

interface ImportInfo {
  module: string;
  imported: string;
}

export const MOUNT_ID = "virtual:agent-ui-render-mount";

const DEFAULT_STRATEGIES: MountStrategy[] = ["routes", "render"];
const ROUTER_MODULES = new Set(["react-router", "react-router-dom"]);
const ROOT_MODULES = new Set(["react-dom/client", "react-dom"]);
const ROOT_FUNCTIONS = new Set(["createRoot", "hydrateRoot"]);
const DATA_ROUTERS = new Set(["createBrowserRouter", "createHashRouter", "createMemoryRouter"]);
const SOURCE = /\.[cm]?[jt]sx?$/;
const HINT = /createBrowserRouter|createHashRouter|createMemoryRouter|Routes|useRoutes|createRoot|hydrateRoot|data-agent-surface/;
const OUTLET = "__agentUIOutlet";
const SURFACE_ATTRIBUTE = "data-agent-surface";
const SURFACE_TAG = "__AgentUISurface";

function scriptKind(id: string) {
  if (/\.tsx$/.test(id)) return ts.ScriptKind.TSX;
  if (/\.jsx$/.test(id)) return ts.ScriptKind.JSX;
  if (/\.[cm]?ts$/.test(id)) return ts.ScriptKind.TS;
  return ts.ScriptKind.JSX;
}

function readImports(source: ts.SourceFile) {
  const named = new Map<string, ImportInfo>();
  const namespaces = new Map<string, string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const module = statement.moduleSpecifier.text;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) {
      namespaces.set(bindings.name.text, module);
      continue;
    }
    for (const element of bindings.elements) {
      named.set(element.name.text, { module, imported: (element.propertyName ?? element.name).text });
    }
  }
  return { named, namespaces };
}

function unwrap(node: ts.Expression): ts.Expression {
  let current = node;
  while (ts.isParenthesizedExpression(current) || ts.isAsExpression(current) || ts.isSatisfiesExpression(current)) {
    current = current.expression;
  }
  return current;
}

function isTrivia(child: ts.JsxChild) {
  return ts.isJsxText(child) && child.containsOnlyTriviaWhiteSpaces;
}

function deepestWrapper(node: ts.JsxElement | ts.JsxFragment, holdsRoutes: (element: ts.JsxElement) => boolean): ts.JsxElement | ts.JsxFragment {
  let current = node;
  for (;;) {
    const children = current.children.filter((child) => !isTrivia(child));
    const only = children.length === 1 ? children[0] : undefined;
    if (only && (ts.isJsxFragment(only) || (ts.isJsxElement(only) && !holdsRoutes(only)))) {
      current = only;
      continue;
    }
    return current;
  }
}

export function transformMount(code: string, id: string, options: MountOptions = {}): MountTransformResult | null {
  if (!HINT.test(code)) return null;
  const strategies = new Set(options.strategies ?? DEFAULT_STRATEGIES);
  const source = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, true, scriptKind(id));
  const { named, namespaces } = readImports(source);
  const out = new MagicString(code);
  const placed: string[] = [];
  const helpers = new Set<string>();
  let outletModule: string | undefined;

  const importedFrom = (expression: ts.Expression, modules: Set<string>, names: Set<string>): string | undefined => {
    if (ts.isIdentifier(expression)) {
      const info = named.get(expression.text);
      return info && modules.has(info.module) && names.has(info.imported) ? info.module : undefined;
    }
    if (ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression)) {
      const module = namespaces.get(expression.expression.text);
      return module && modules.has(module) && names.has(expression.name.text) ? module : undefined;
    }
    return undefined;
  };

  const tagFrom = (tag: ts.JsxTagNameExpression, names: Set<string>) =>
    ts.isIdentifier(tag) || ts.isPropertyAccessExpression(tag) ? importedFrom(tag as ts.Expression, ROUTER_MODULES, names) : undefined;

  const wrapExpression = (node: ts.Node, kind: "routes" | "render") => {
    helpers.add("__agentUIWithMount");
    const inJsxChild = ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent);
    const open = `__agentUIWithMount(`;
    const close = `, "${kind}")`;
    out.appendLeft(node.getStart(source), inJsxChild ? `{${open}` : open);
    out.prependRight(node.getEnd(), inJsxChild ? `${close}}` : close);
  };

  const line = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;

  const placeInRender = (argument: ts.Expression) => {
    const target = unwrap(argument);
    if (strategies.has("render-wrap") || !(ts.isJsxElement(target) || ts.isJsxFragment(target))) {
      wrapExpression(argument, "render");
      placed.push(`render:${line(argument)}:beside`);
      return;
    }
    const wrapper = deepestWrapper(target, (element) => Boolean(tagFrom(element.openingElement.tagName, new Set(["Routes"]))));
    helpers.add("__agentUIMountElement");
    const end = ts.isJsxElement(wrapper) ? wrapper.closingElement.getStart(source) : wrapper.closingFragment.getStart(source);
    out.prependRight(end, `{__agentUIMountElement("render")}`);
    const name = ts.isJsxElement(wrapper) ? wrapper.openingElement.tagName.getText(source) : "<>";
    placed.push(`render:${line(argument)}:inside ${name}`);
  };

  const placeSurface = (node: ts.JsxElement | ts.JsxSelfClosingElement) => {
    const opening = ts.isJsxElement(node) ? node.openingElement : node;
    if (!ts.isIdentifier(opening.tagName) || !/^[a-z][\w-]*$/.test(opening.tagName.text)) return false;
    const marked = opening.attributes.properties.some(
      (attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText(source) === SURFACE_ATTRIBUTE,
    );
    if (!marked || (ts.isJsxElement(node) && node.children.some((child) => !isTrivia(child)))) return false;
    const tag = opening.tagName.text;
    helpers.add(SURFACE_TAG);
    out.overwrite(opening.tagName.getStart(source), opening.tagName.getEnd(), tag === "div" ? SURFACE_TAG : `${SURFACE_TAG} __as="${tag}"`);
    if (ts.isJsxElement(node)) out.overwrite(node.closingElement.tagName.getStart(source), node.closingElement.tagName.getEnd(), SURFACE_TAG);
    placed.push(`surface:${line(node)}:<${tag}>`);
    return true;
  };

  const hasRootImport =
    [...named.values()].some((info) => ROOT_MODULES.has(info.module) && ROOT_FUNCTIONS.has(info.imported)) ||
    [...namespaces.values()].some((module) => ROOT_MODULES.has(module));

  const visit = (node: ts.Node) => {
    if ((ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) && placeSurface(node)) {
      ts.forEachChild(node, visit);
      return;
    }
    if (strategies.has("routes")) {
      if (ts.isCallExpression(node) && node.arguments.length > 0) {
        const module = importedFrom(node.expression, ROUTER_MODULES, DATA_ROUTERS);
        if (module) {
          helpers.add("__agentUIRoutes");
          outletModule ??= module;
          const routes = node.arguments[0];
          out.appendLeft(routes.getStart(source), "__agentUIRoutes(");
          out.prependRight(routes.getEnd(), `, ${OUTLET})`);
          placed.push(`routes:${line(node)}:${node.expression.getText(source)}`);
        } else if (importedFrom(node.expression, ROUTER_MODULES, new Set(["useRoutes"]))) {
          wrapExpression(node, "routes");
          placed.push(`routes:${line(node)}:useRoutes`);
        }
      }
      const tag = ts.isJsxElement(node) ? node.openingElement.tagName : ts.isJsxSelfClosingElement(node) ? node.tagName : undefined;
      if (tag && tagFrom(tag, new Set(["Routes"]))) {
        wrapExpression(node, "routes");
        placed.push(`routes:${line(node)}:<Routes>`);
        return;
      }
    }

    if ((strategies.has("render") || strategies.has("render-wrap")) && hasRootImport && ts.isCallExpression(node)) {
      const callee = node.expression;
      if (ts.isPropertyAccessExpression(callee) && callee.name.text === "render" && node.arguments.length === 1) {
        placeInRender(node.arguments[0]);
      } else if (importedFrom(callee, ROOT_MODULES, new Set(["hydrateRoot"])) && node.arguments.length >= 2) {
        placeInRender(node.arguments[1]);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  if (placed.length === 0) return null;
  const imports = [`import { ${[...helpers].sort().join(", ")} } from "${MOUNT_ID}";`];
  if (outletModule) imports.push(`import { Outlet as ${OUTLET} } from "${outletModule}";`);
  out.prepend(`${imports.join("\n")}\n`);
  return { code: out.toString(), map: out.generateMap({ hires: true, source: id, includeContent: true }), placed };
}

export function renderMount(options: MountOptions = {}): Plugin {
  const mountFile = fileURLToPath(new URL("./mount.tsx", import.meta.url));
  return {
    name: "agent-ui:render-mount",
    enforce: "pre",
    resolveId(id) {
      return id === MOUNT_ID ? mountFile : null;
    },
    transform(code, id) {
      if (id.startsWith("\0") || id.includes("/node_modules/") || id === mountFile) return null;
      const file = id.split("?")[0];
      if (!SOURCE.test(file)) return null;
      const result = transformMount(code, file, options);
      return result ? { code: result.code, map: result.map } : null;
    },
  };
}
