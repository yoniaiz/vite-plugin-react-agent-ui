import path from "node:path";
import ts from "typescript";
import type { SourceLocation } from "./types.ts";

export type Value =
  | { kind: "text"; text: string; loc: SourceLocation }
  | { kind: "translation"; key?: string; fallback?: string; fn: string; loc: SourceLocation }
  | { kind: "prop"; name: string; loc: SourceLocation }
  | { kind: "data"; expression: string; source: "prop" | "data"; node: ts.Expression; loc: SourceLocation }
  | { kind: "map"; source: ts.Expression; params: readonly ts.ParameterDeclaration[]; indexes: number[]; loc: SourceLocation }
  | { kind: "literal"; value: boolean | number | null }
  | { kind: "elements"; indexes: number[] }
  | { kind: "either"; options: Value[] }
  | { kind: "node"; node: ts.Expression };

export interface ComponentDecl {
  name: string;
  node: ts.Node;
  fn?: ts.SignatureDeclaration;
  lazy?: boolean;
}

export type Target =
  | { kind: "intrinsic"; name: string }
  | { kind: "fragment" }
  | { kind: "project"; name: string; decl: ComponentDecl; file: string }
  | { kind: "package"; name: string; module?: string }
  | { kind: "unresolved"; name: string; reason: "no-declaration" | "not-a-component" | "lazy-module-not-found" };

export interface ElementFact {
  tag: string;
  target: Target;
  attrs: Map<string, Value>;
  spreadsProps: boolean;
  children: Value[];
  node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment;
  loc: SourceLocation;
}

export interface NavigationFact {
  to: Value;
  loc: SourceLocation;
}

export interface ComponentFacts {
  elements: ElementFact[];
  roots: number[];
  navigations: NavigationFact[];
}

export type StaticEnv = ReadonlyMap<ts.Symbol, unknown>;

export interface ProjectContext {
  root: string;
  program: ts.Program;
  checker: ts.TypeChecker;
  projectFiles(): ts.SourceFile[];
  loc(node: ts.Node): SourceLocation;
  relativeFile(sf: ts.SourceFile): string;
  isProjectFile(sf: ts.SourceFile): boolean;
  declarationOf(node: ts.Node): ts.Declaration | undefined;
  componentFromExpression(expr: ts.Expression): Target | undefined;
  moduleExport(specifier: string, fromFile: string, name: string): ts.Declaration | undefined;
  lazyImport(node: ts.Node, defaultExports: string[]): Target | undefined;
  facts(scope: ts.Node, fn?: ts.SignatureDeclaration): ComponentFacts;
  calleeName(call: ts.CallExpression): string | undefined;
  staticValue(expr: ts.Expression, env: StaticEnv): unknown;
  bindParams(params: readonly ts.ParameterDeclaration[], args: unknown[], env: StaticEnv): StaticEnv;
}

const TRANSLATE_FUNCTIONS = new Set(["t", "$t", "translate", "__", "formatMessage"]);
const TRANSLATE_TAGS = new Set(["Trans", "FormattedMessage", "Translate", "Translation"]);
const LAZY_FUNCTIONS = new Set(["lazy", "lazyWithPreload", "loadable"]);
const NAVIGATE_FUNCTIONS = new Set(["navigate", "redirect"]);
const MAP_METHODS = new Set(["map", "flatMap"]);
const STATIC_REFERENCE_LIMIT = 32;

function unwrap(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isTypeAssertionExpression(current)
  ) {
    current = current.expression;
  }

  return current;
}

export { unwrap };

function isJsxLike(node: ts.Node): node is ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment {
  return ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node);
}

function cleanJsxText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function stringOf(expr: ts.Expression | undefined): string | undefined {
  if (!expr) return undefined;

  const inner = unwrap(expr);
  if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) return inner.text;

  return undefined;
}

function propertyOf(obj: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  for (const prop of obj.properties) {
    if (ts.isPropertyAssignment(prop) && prop.name.getText() === name) return prop.initializer;
    if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === name) return prop.name;
    if (ts.isMethodDeclaration(prop) && prop.name.getText() === name) return undefined;
  }

  return undefined;
}

export { propertyOf, stringOf, isJsxLike };

export function createProjectContext(root: string, program: ts.Program): ProjectContext {
  const checker = program.getTypeChecker();
  const options = program.getCompilerOptions();
  const factsMemo = new Map<ts.Node, ComponentFacts>();

  function relativeFile(sf: ts.SourceFile): string {
    return path.relative(root, sf.fileName).split(path.sep).join("/");
  }

  function loc(node: ts.Node): SourceLocation {
    const sf = node.getSourceFile();
    const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));

    return { file: relativeFile(sf), line: line + 1, column: character + 1 };
  }

  function isProjectFile(sf: ts.SourceFile): boolean {
    return !sf.isDeclarationFile && !program.isSourceFileFromExternalLibrary(sf) && !sf.fileName.includes("/node_modules/");
  }

  function projectFiles(): ts.SourceFile[] {
    return program.getSourceFiles().filter(isProjectFile);
  }

  function calleeName(call: ts.CallExpression): string | undefined {
    const callee = unwrap(call.expression);
    if (ts.isIdentifier(callee)) return callee.text;
    if (ts.isPropertyAccessExpression(callee)) return callee.name.text;

    return undefined;
  }

  function resolveAlias(symbol: ts.Symbol): ts.Symbol {
    return symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  }

  function declarationOf(node: ts.Node): ts.Declaration | undefined {
    const symbol = checker.getSymbolAtLocation(node);
    if (!symbol) return undefined;

    const target = resolveAlias(symbol);
    if (ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node) {
      const value = checker.getShorthandAssignmentValueSymbol(node.parent);
      if (value) return resolveAlias(value).valueDeclaration ?? resolveAlias(value).declarations?.[0];
    }

    return target.valueDeclaration ?? target.declarations?.[0];
  }

  function importModuleOf(symbol: ts.Symbol | undefined): string | undefined {
    const decl = symbol?.declarations?.[0];
    if (!decl) return undefined;

    let current: ts.Node | undefined = decl;
    while (current && !ts.isImportDeclaration(current)) current = current.parent;

    return current ? stringOf(current.moduleSpecifier) : undefined;
  }

  function moduleSymbol(specifier: string, fromFile: string): ts.Symbol | undefined {
    const resolved = ts.resolveModuleName(specifier, fromFile, options, ts.sys).resolvedModule;
    if (!resolved) return undefined;

    const sf = program.getSourceFile(resolved.resolvedFileName);

    return sf ? checker.getSymbolAtLocation(sf) : undefined;
  }

  function moduleExport(specifier: string, fromFile: string, name: string): ts.Declaration | undefined {
    const mod = moduleSymbol(specifier, fromFile);
    if (!mod) return undefined;

    const exported = checker.getExportsOfModule(mod).find((s) => s.name === name);
    if (!exported) return undefined;

    const target = resolveAlias(exported);

    return target.valueDeclaration ?? target.declarations?.[0];
  }

  function findImportCall(node: ts.Node): ts.CallExpression | undefined {
    let found: ts.CallExpression | undefined;

    function visit(n: ts.Node) {
      if (found) return;
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) {
        found = n;
        return;
      }
      ts.forEachChild(n, visit);
    }

    visit(node);

    return found;
  }

  function exportNameAfterImport(call: ts.CallExpression): string | undefined {
    let current: ts.Node = call;
    while (ts.isParenthesizedExpression(current.parent) || ts.isAwaitExpression(current.parent)) current = current.parent;

    const parent = current.parent;
    if (ts.isPropertyAccessExpression(parent) && parent.expression === current) {
      if (parent.name.text !== "then") return parent.name.text;

      const thenCall = parent.parent;
      if (!ts.isCallExpression(thenCall)) return undefined;

      const handler = thenCall.arguments[0];
      if (!handler || !(ts.isArrowFunction(handler) || ts.isFunctionExpression(handler))) return undefined;

      const body = ts.isArrowFunction(handler) && !ts.isBlock(handler.body) ? unwrap(handler.body) : undefined;
      if (!body) return undefined;
      if (ts.isPropertyAccessExpression(body)) return body.name.text;

      if (ts.isObjectLiteralExpression(body)) {
        for (const key of ["default", "Component", "component"]) {
          const value = propertyOf(body, key);
          if (value && ts.isPropertyAccessExpression(unwrap(value))) return (unwrap(value) as ts.PropertyAccessExpression).name.text;
        }
      }
    }

    return undefined;
  }

  function lazyImport(node: ts.Node, defaultExports: string[]): Target | undefined {
    const call = findImportCall(node);
    if (!call) return undefined;

    const specifier = stringOf(call.arguments[0]);
    const name = specifier ? specifier : "import()";
    if (!specifier) return { kind: "unresolved", name, reason: "lazy-module-not-found" };

    const explicit = exportNameAfterImport(call);
    const names = explicit ? [explicit] : defaultExports;
    const fromFile = node.getSourceFile().fileName;

    for (const exportName of names) {
      const decl = moduleExport(specifier, fromFile, exportName);
      if (!decl) continue;

      const generic = exportName === "default" || exportName === "Component";
      const target = targetFromDeclaration(decl, undefined, generic ? fileBaseName(decl) : exportName);
      if (target.kind === "project") return { ...target, decl: { ...target.decl, lazy: true } };

      return target;
    }

    return { kind: "unresolved", name, reason: "lazy-module-not-found" };
  }

  function fileBaseName(decl: ts.Node): string {
    const named = (decl as { name?: ts.Node }).name;
    const file = path.basename(decl.getSourceFile().fileName).replace(/\.[^.]+$/, "");
    if (file !== "index") return file;

    return named && ts.isIdentifier(named) ? named.text : path.basename(path.dirname(decl.getSourceFile().fileName));
  }

  function componentFromNode(node: ts.Node, name: string, seen: Set<ts.Node>): ComponentDecl | Target | undefined {
    if (seen.has(node)) return undefined;
    seen.add(node);

    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
      return { name, node, fn: node };
    }

    if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) return { name, node };

    if (ts.isVariableDeclaration(node)) return node.initializer ? componentFromNode(node.initializer, name, seen) : undefined;
    if (ts.isExportAssignment(node)) return componentFromNode(node.expression, name, seen);
    if (ts.isPropertyAssignment(node)) return componentFromNode(node.initializer, name, seen);

    if (!ts.isExpression(node)) return undefined;

    const expr = unwrap(node);
    if (expr !== node) return componentFromNode(expr, name, seen);

    if (ts.isIdentifier(expr) || ts.isPropertyAccessExpression(expr)) {
      const decl = declarationOf(ts.isPropertyAccessExpression(expr) ? expr.name : expr);

      return decl ? targetFromDeclaration(decl, seen, name) : undefined;
    }

    if (ts.isConditionalExpression(expr)) {
      const literal = stringOf(expr.whenTrue) ?? stringOf(expr.whenFalse);
      if (literal) return { kind: "intrinsic", name: literal };
    }

    if (ts.isCallExpression(expr)) {
      const callee = calleeName(expr);
      if (callee && LAZY_FUNCTIONS.has(callee)) return lazyImport(expr, ["default"]);

      for (const arg of expr.arguments) {
        const inner = unwrap(arg);
        if (ts.isArrowFunction(inner) || ts.isFunctionExpression(inner) || ts.isIdentifier(inner)) {
          const found = componentFromNode(inner, name, seen);
          if (found) return found;
        }
      }
    }

    return undefined;
  }

  function targetFromDeclaration(decl: ts.Declaration, seen: Set<ts.Node> | undefined, name: string): Target {
    const sf = decl.getSourceFile();
    if (!isProjectFile(sf)) return { kind: "package", name };

    const found = componentFromNode(decl, name, seen ?? new Set());
    if (!found) return { kind: "unresolved", name, reason: "not-a-component" };
    if ("kind" in found) return found;

    return { kind: "project", name, decl: found, file: relativeFile(found.node.getSourceFile()) };
  }

  function componentFromExpression(expr: ts.Expression): Target | undefined {
    const inner = unwrap(expr);
    if (ts.isArrowFunction(inner) || ts.isFunctionExpression(inner)) {
      return { kind: "project", name: "(inline)", decl: { name: "(inline)", node: inner, fn: inner }, file: relativeFile(inner.getSourceFile()) };
    }

    if (ts.isCallExpression(inner)) {
      const callee = calleeName(inner);
      if (callee && (LAZY_FUNCTIONS.has(callee) || callee === "lazyRouteComponent")) return lazyImport(inner, ["default"]);
    }

    if (ts.isIdentifier(inner) || ts.isPropertyAccessExpression(inner)) return resolveTagName(inner);

    return undefined;
  }

  function resolveTagName(tag: ts.JsxTagNameExpression | ts.Identifier | ts.PropertyAccessExpression): Target {
    const text = tag.getText();

    if (ts.isJsxNamespacedName(tag)) return { kind: "intrinsic", name: text };
    if (ts.isIdentifier(tag) && /^[a-z]/.test(text)) return { kind: "intrinsic", name: text };
    if (tag.kind === ts.SyntaxKind.ThisKeyword) return { kind: "unresolved", name: text, reason: "no-declaration" };

    let leftmost: ts.Expression = tag as ts.Expression;
    while (ts.isPropertyAccessExpression(leftmost)) leftmost = leftmost.expression;

    const leftSymbol = ts.isIdentifier(leftmost) ? checker.getSymbolAtLocation(leftmost) : undefined;
    const module = importModuleOf(leftSymbol);
    const nameNode = ts.isPropertyAccessExpression(tag) ? tag.name : tag;
    const decl = ts.isIdentifier(nameNode) || ts.isPrivateIdentifier(nameNode) ? declarationOf(nameNode) : undefined;

    if (!decl) {
      if (module && !module.startsWith(".")) return { kind: "package", name: text, module };

      return { kind: "unresolved", name: text, reason: "no-declaration" };
    }

    const target = targetFromDeclaration(decl, undefined, text);
    if (target.kind === "package") return { ...target, module };

    return target;
  }

  function propertyKey(name: ts.PropertyName): string | undefined {
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;

    return undefined;
  }

  function staticValue(raw: ts.Expression, env: StaticEnv, budget = { left: STATIC_REFERENCE_LIMIT }): unknown {
    const expr = unwrap(raw);

    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return expr.text;
    if (ts.isNumericLiteral(expr)) return Number(expr.text);
    if (expr.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (expr.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (expr.kind === ts.SyntaxKind.NullKeyword) return null;

    if (ts.isTemplateExpression(expr)) {
      let out = expr.head.text;
      for (const span of expr.templateSpans) {
        const part = staticValue(span.expression, env, budget);
        if (typeof part !== "string" && typeof part !== "number") return undefined;
        out += String(part) + span.literal.text;
      }

      return out;
    }

    if (ts.isArrayLiteralExpression(expr)) {
      const out: unknown[] = [];
      for (const el of expr.elements) {
        if (ts.isSpreadElement(el)) {
          const spread = staticValue(el.expression, env, budget);
          if (!Array.isArray(spread)) return undefined;
          out.push(...spread);
        } else {
          out.push(staticValue(el, env, budget));
        }
      }

      return out;
    }

    if (ts.isObjectLiteralExpression(expr)) {
      const out: Record<string, unknown> = {};
      for (const prop of expr.properties) {
        if (ts.isPropertyAssignment(prop)) {
          const key = propertyKey(prop.name);
          if (key !== undefined) out[key] = staticValue(prop.initializer, env, budget);
        } else if (ts.isShorthandPropertyAssignment(prop)) {
          out[prop.name.text] = staticValue(prop.name, env, budget);
        } else if (ts.isSpreadAssignment(prop)) {
          const spread = staticValue(prop.expression, env, budget);
          if (spread && typeof spread === "object") Object.assign(out, spread);
        }
      }

      return out;
    }

    if (ts.isIdentifier(expr)) {
      const symbol = checker.getSymbolAtLocation(expr);
      if (symbol && env.has(symbol)) return env.get(symbol);
      if (budget.left-- <= 0) return undefined;

      const decl = declarationOf(expr);
      if (!decl || !ts.isVariableDeclaration(decl) || !decl.initializer || !ts.isIdentifier(decl.name)) return undefined;
      if (!(ts.getCombinedNodeFlags(decl) & ts.NodeFlags.Const)) return undefined;

      return staticValue(decl.initializer, env, budget);
    }

    if (ts.isPropertyAccessExpression(expr)) {
      const target = staticValue(expr.expression, env, budget);
      if (Array.isArray(target) && expr.name.text === "length") return target.length;
      if (target && typeof target === "object") return (target as Record<string, unknown>)[expr.name.text];

      return undefined;
    }

    if (ts.isElementAccessExpression(expr)) {
      const target = staticValue(expr.expression, env, budget);
      const key = staticValue(expr.argumentExpression, env, budget);
      if (target && typeof target === "object" && (typeof key === "string" || typeof key === "number")) {
        return (target as Record<string, unknown>)[key];
      }

      return undefined;
    }

    if (ts.isBinaryExpression(expr)) {
      const op = expr.operatorToken.kind;
      if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken) {
        const left = staticValue(expr.left, env, budget);

        return left ?? staticValue(expr.right, env, budget);
      }
      if (op === ts.SyntaxKind.PlusToken) {
        const left = staticValue(expr.left, env, budget);
        const right = staticValue(expr.right, env, budget);
        if ((typeof left === "string" || typeof left === "number") && (typeof right === "string" || typeof right === "number")) {
          return typeof left === "number" && typeof right === "number" ? left + right : `${left}${right}`;
        }
      }

      return undefined;
    }

    if (ts.isCallExpression(expr) && ts.isPropertyAccessExpression(expr.expression)) {
      const owner = expr.expression.expression;
      const method = expr.expression.name.text;
      if (ts.isIdentifier(owner) && owner.text === "Object" && expr.arguments[0]) {
        const obj = staticValue(expr.arguments[0], env, budget);
        if (!obj || typeof obj !== "object") return undefined;
        if (method === "values") return Object.values(obj);
        if (method === "keys") return Object.keys(obj);
        if (method === "entries") return Object.entries(obj);
      }
    }

    return undefined;
  }

  function bindName(name: ts.BindingName, value: unknown, env: Map<ts.Symbol, unknown>) {
    if (ts.isIdentifier(name)) {
      const symbol = checker.getSymbolAtLocation(name);
      if (symbol) env.set(symbol, value);
      return;
    }

    const source = value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;

    if (ts.isObjectBindingPattern(name)) {
      for (const el of name.elements) {
        if (el.dotDotDotToken) continue;

        const keyNode = el.propertyName ?? el.name;
        const key = ts.isIdentifier(keyNode) || ts.isStringLiteral(keyNode) ? keyNode.text : undefined;
        const fallback = el.initializer ? staticValue(el.initializer, env) : undefined;
        bindName(el.name, key !== undefined && source ? source[key] ?? fallback : fallback, env);
      }
      return;
    }

    name.elements.forEach((el, i) => {
      if (ts.isBindingElement(el) && !el.dotDotDotToken) bindName(el.name, Array.isArray(value) ? value[i] : undefined, env);
    });
  }

  function bindParams(params: readonly ts.ParameterDeclaration[], args: unknown[], env: StaticEnv): StaticEnv {
    const next = new Map(env);
    params.forEach((param, i) => bindName(param.name, args[i], next));

    return next;
  }

  function translationOfCall(call: ts.CallExpression): Value | undefined {
    const name = calleeName(call);
    if (!name || !TRANSLATE_FUNCTIONS.has(name)) return undefined;

    const first = call.arguments[0] ? unwrap(call.arguments[0]) : undefined;
    const second = call.arguments[1] ? unwrap(call.arguments[1]) : undefined;

    let key = stringOf(first);
    let fallback = stringOf(second);

    if (first && ts.isObjectLiteralExpression(first)) {
      key = stringOf(propertyOf(first, "id"));
      fallback = stringOf(propertyOf(first, "defaultMessage"));
    }

    if (second && ts.isObjectLiteralExpression(second)) fallback = stringOf(propertyOf(second, "defaultValue"));

    return { kind: "translation", key, fallback, fn: name, loc: loc(call) };
  }

  function facts(scope: ts.Node, fn?: ts.SignatureDeclaration): ComponentFacts {
    const memo = factsMemo.get(scope);
    if (memo) return memo;

    const result: ComponentFacts = { elements: [], roots: [], navigations: [] };
    factsMemo.set(scope, result);

    function isInParams(decl: ts.Node): boolean {
      if (!fn) return false;

      return fn.parameters.some((p) => decl.pos >= p.pos && decl.end <= p.end);
    }

    function rootIdentifier(expr: ts.Expression): ts.Identifier | undefined {
      let current = unwrap(expr);
      while (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current) || ts.isCallExpression(current)) {
        current = unwrap(current.expression);
      }

      return ts.isIdentifier(current) ? current : undefined;
    }

    function propReference(expr: ts.Expression): { name?: string; fromProps: boolean } {
      const root = rootIdentifier(expr);
      if (!root) return { fromProps: false };

      const symbol = checker.getSymbolAtLocation(root);
      const decl = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
      if (!decl || !isInParams(decl)) return { fromProps: false };

      const inner = unwrap(expr);
      if (ts.isBindingElement(decl) && !decl.dotDotDotToken) {
        if (inner === root) {
          const prop = decl.propertyName ?? decl.name;

          return { name: ts.isIdentifier(prop) ? prop.text : prop.getText(), fromProps: true };
        }

        return { fromProps: true };
      }

      if (ts.isPropertyAccessExpression(inner) && unwrap(inner.expression) === root) {
        return { name: inner.name.text, fromProps: true };
      }

      return { fromProps: true };
    }

    function spreadsProps(expr: ts.Expression): boolean {
      const inner = unwrap(expr);
      if (!ts.isIdentifier(inner)) return false;

      const symbol = checker.getSymbolAtLocation(inner);
      const decl = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
      if (!decl || !isInParams(decl)) return false;

      return ts.isParameter(decl) || (ts.isBindingElement(decl) && !!decl.dotDotDotToken);
    }

    function hasJsxInitializer(id: ts.Identifier): boolean {
      const decl = declarationOf(id);
      if (!decl || !ts.isVariableDeclaration(decl) || !decl.initializer) return false;

      let found = false;
      function visit(n: ts.Node) {
        if (found) return;
        if (isJsxLike(n)) {
          found = true;
          return;
        }
        ts.forEachChild(n, visit);
      }
      visit(decl.initializer);

      return found;
    }

    function constString(id: ts.Identifier): string | undefined {
      const decl = declarationOf(id);
      if (!decl || !ts.isVariableDeclaration(decl)) return undefined;
      if (!(ts.getCombinedNodeFlags(decl) & ts.NodeFlags.Const)) return undefined;

      return stringOf(decl.initializer);
    }

    function collectNested(expr: ts.Node): number[] {
      const found: number[] = [];

      function visit(n: ts.Node) {
        if (isJsxLike(n)) {
          found.push(element(n));
          return;
        }
        if (ts.isCallExpression(n)) navigation(n);
        ts.forEachChild(n, visit);
      }

      visit(expr);

      return found;
    }

    function valueOf(raw: ts.Expression): Value | undefined {
      const expr = unwrap(raw);

      if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return { kind: "text", text: expr.text, loc: loc(expr) };
      if (ts.isNumericLiteral(expr)) return { kind: "literal", value: Number(expr.text) };
      if (expr.kind === ts.SyntaxKind.TrueKeyword) return { kind: "literal", value: true };
      if (expr.kind === ts.SyntaxKind.FalseKeyword) return { kind: "literal", value: false };
      if (expr.kind === ts.SyntaxKind.NullKeyword) return { kind: "literal", value: null };

      if (ts.isConditionalExpression(expr)) {
        const options = [valueOf(expr.whenTrue), valueOf(expr.whenFalse)].filter((v): v is Value => !!v);

        return options.length ? { kind: "either", options } : undefined;
      }

      if (ts.isBinaryExpression(expr)) {
        const op = expr.operatorToken.kind;
        if (op === ts.SyntaxKind.AmpersandAmpersandToken) return valueOf(expr.right);
        if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
          const options = [valueOf(expr.left), valueOf(expr.right)].filter((v): v is Value => !!v);

          return options.length ? { kind: "either", options } : undefined;
        }
      }

      if (ts.isCallExpression(expr)) {
        const translated = translationOfCall(expr);
        if (translated) return translated;

        const mapped = mapValue(expr);
        if (mapped) return mapped;
      }

      const nested = collectNested(expr);
      if (nested.length) return { kind: "elements", indexes: nested };

      if (ts.isIdentifier(expr)) {
        const constant = constString(expr);
        if (constant !== undefined) return { kind: "text", text: constant, loc: loc(expr) };
        if (hasJsxInitializer(expr)) return undefined;
      }

      if (
        ts.isIdentifier(expr) ||
        ts.isPropertyAccessExpression(expr) ||
        ts.isElementAccessExpression(expr) ||
        ts.isCallExpression(expr) ||
        ts.isTemplateExpression(expr)
      ) {
        const ref = propReference(expr);
        if (ref.name) return { kind: "prop", name: ref.name, loc: loc(expr) };

        return { kind: "data", expression: expr.getText(), source: ref.fromProps ? "prop" : "data", node: expr, loc: loc(expr) };
      }

      return undefined;
    }

    function mapValue(call: ts.CallExpression): Value | undefined {
      const callee = unwrap(call.expression);
      if (!ts.isPropertyAccessExpression(callee) || !MAP_METHODS.has(callee.name.text)) return undefined;

      const callback = call.arguments[0] ? unwrap(call.arguments[0]) : undefined;
      if (!callback || !(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) return undefined;

      const indexes = collectNested(callback.body);
      if (!indexes.length) return undefined;

      return { kind: "map", source: callee.expression, params: callback.parameters, indexes, loc: loc(call) };
    }

    function translationTag(node: ts.JsxElement | ts.JsxSelfClosingElement): Value | undefined {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      const tag = opening.tagName.getText();
      if (!TRANSLATE_TAGS.has(tag)) return undefined;

      let key: string | undefined;
      let fallback: string | undefined;

      for (const attr of opening.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || !attr.initializer) continue;

        const name = attr.name.getText();
        const init = attr.initializer;
        const value = ts.isStringLiteral(init) ? init.text : ts.isJsxExpression(init) ? stringOf(init.expression) : undefined;
        if (name === "i18nKey" || name === "id") key = value;
        if (name === "defaultMessage" || name === "defaults" || name === "message") fallback = value;
      }

      if (ts.isJsxElement(node)) {
        const text = cleanJsxText(node.children.map((c) => (ts.isJsxText(c) ? c.text : "")).join(" "));
        if (text) fallback ??= text;
      }

      return { kind: "translation", key, fallback, fn: tag, loc: loc(node) };
    }

    function childValue(child: ts.JsxChild): Value | undefined {
      if (ts.isJsxText(child)) {
        const text = cleanJsxText(child.text);

        return text ? { kind: "text", text, loc: loc(child) } : undefined;
      }

      if (ts.isJsxExpression(child)) return child.expression ? valueOf(child.expression) : undefined;

      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
        const translated = translationTag(child);
        if (translated) return translated;
      }

      if (isJsxLike(child)) return { kind: "elements", indexes: [element(child)] };

      return undefined;
    }

    function navigation(call: ts.CallExpression) {
      const name = calleeName(call);
      if (!name || !NAVIGATE_FUNCTIONS.has(name) || !call.arguments[0]) return;

      let arg = unwrap(call.arguments[0]);
      if (ts.isObjectLiteralExpression(arg)) {
        const to = propertyOf(arg, "to");
        if (!to) return;
        arg = unwrap(to);
      }

      const to = valueOf(arg);
      if (to) result.navigations.push({ to, loc: loc(call) });
    }

    function element(node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment): number {
      const index = result.elements.length;
      const fact: ElementFact = {
        tag: "",
        target: { kind: "fragment" },
        attrs: new Map(),
        spreadsProps: false,
        children: [],
        node,
        loc: loc(node),
      };
      result.elements.push(fact);

      if (!ts.isJsxFragment(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : node;
        fact.tag = opening.tagName.getText();
        fact.target = fact.tag === "Fragment" || fact.tag === "React.Fragment" ? { kind: "fragment" } : resolveTagName(opening.tagName);

        for (const attr of opening.attributes.properties) {
          if (ts.isJsxSpreadAttribute(attr)) {
            if (spreadsProps(attr.expression)) fact.spreadsProps = true;
            collectNested(attr.expression);
            continue;
          }

          const name = attr.name.getText();
          if (!attr.initializer) {
            fact.attrs.set(name, { kind: "literal", value: true });
            continue;
          }

          if (ts.isStringLiteral(attr.initializer)) {
            fact.attrs.set(name, { kind: "text", text: attr.initializer.text, loc: loc(attr.initializer) });
            continue;
          }

          if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
            const value = valueOf(attr.initializer.expression);
            if (value) fact.attrs.set(name, value);
            else fact.attrs.set(name, { kind: "node", node: attr.initializer.expression });
            continue;
          }

          if (isJsxLike(attr.initializer)) fact.attrs.set(name, { kind: "elements", indexes: [element(attr.initializer)] });
        }
      }

      const children = ts.isJsxSelfClosingElement(node) ? [] : node.children;
      for (const child of children) {
        const value = childValue(child);
        if (value) fact.children.push(value);
      }

      return index;
    }

    function visit(node: ts.Node) {
      if (isJsxLike(node)) {
        result.roots.push(element(node));
        return;
      }

      if (ts.isCallExpression(node)) navigation(node);
      ts.forEachChild(node, visit);
    }

    visit(scope);

    return result;
  }

  return {
    root,
    program,
    checker,
    projectFiles,
    loc,
    relativeFile,
    isProjectFile,
    declarationOf,
    componentFromExpression,
    moduleExport,
    lazyImport,
    facts,
    calleeName,
    staticValue: (expr, env) => staticValue(expr, env),
    bindParams,
  };
}
