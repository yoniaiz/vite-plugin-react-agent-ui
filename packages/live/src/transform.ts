import MagicString from "magic-string";
import ts from "typescript";

export const RUNTIME_ID = "virtual:agent-ui-live";

export type FunctionNode = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction;

export interface FoundFunction {
  kind: "component" | "hook";
  name: string;
  line: number;
  node: FunctionNode;
  useCalls: string[];
  hookCalls: string[];
  packageHookCalls: string[];
  nestedCalls: string[];
  moduleData?: string[];
}

export interface Analysis {
  source: ts.SourceFile;
  functions: FoundFunction[];
  imports: Map<string, string>;
  imported: Map<string, string>;
  signatures: { name: string; params: string }[];
  moduleVars: Set<string>;
}

export interface TransformInput {
  code: string;
  id: string;
  file: string;
  appHooks: Set<string>;
  appComponents: Set<string>;
  appActions?: Map<string, string>;
  analysis?: Analysis;
  decide(found: FoundFunction): { instrument: boolean; screen: boolean };
}

const HOC = /^(memo|forwardRef)$/;
const EFFECT = /^use(Effect|LayoutEffect|InsertionEffect|Callback)$/;
const REACT_MODULE = /^react(-dom)?(\/|$)/;
const PASS_THROUGH = /(^|\.)(Fragment|Suspense|StrictMode|Profiler|Provider|Consumer)$/;
const BUILDS_LIST = /^(map|filter|flatMap|slice|concat|sort|toSorted|from)$/;
const NOT_DATA_PROP = /^(on[A-Z].*|key|ref|children|className|style|sx|id|as|component)$/;

function scriptKind(id: string) {
  if (/\.tsx$/.test(id)) return ts.ScriptKind.TSX;
  if (/\.jsx$/.test(id)) return ts.ScriptKind.JSX;
  if (/\.[cm]?ts$/.test(id)) return ts.ScriptKind.TS;
  return ts.ScriptKind.JSX;
}

function isFunctionLike(node: ts.Node): boolean {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isClassLike(node) ||
    ts.isGetAccessor(node) ||
    ts.isSetAccessor(node) ||
    ts.isConstructorDeclaration(node)
  );
}

function unwrapFunction(expr: ts.Expression): FunctionNode | null {
  let node: ts.Expression = expr;
  while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    node = node.expression;
  }
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return node;
  if (ts.isCallExpression(node) && node.arguments.length > 0) {
    const callee = node.expression;
    const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : "";
    if (HOC.test(name)) return unwrapFunction(node.arguments[0]);
  }
  return null;
}

function hasJsx(node: ts.Node): boolean {
  let found = false;
  const visit = (child: ts.Node) => {
    if (found) return;
    if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
      found = true;
      return;
    }
    ts.forEachChild(child, visit);
  };
  ts.forEachChild(node, visit);
  return found;
}

function isAsync(node: FunctionNode) {
  return !!node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) || !!(node as ts.FunctionDeclaration).asteriskToken;
}

function useCallsIn(node: FunctionNode) {
  const calls = new Set<string>();
  const visit = (child: ts.Node) => {
    if (ts.isCallExpression(child) && ts.isIdentifier(child.expression) && /^use[A-Z0-9]/.test(child.expression.text)) {
      calls.add(child.expression.text);
    }
    ts.forEachChild(child, visit);
  };
  if (node.body) visit(node.body);
  return [...calls];
}

function handlerCallsIn(node: FunctionNode) {
  const handlers: ts.Node[] = [];
  const locals = new Map<string, ts.Node>();
  const calls = new Set<string>();
  const find = (child: ts.Node) => {
    if (ts.isJsxAttribute(child) && /^on[A-Z]/.test(child.name.getText()) && child.initializer && ts.isJsxExpression(child.initializer)) {
      const value = child.initializer.expression;
      if (value && ts.isIdentifier(value)) calls.add(value.text);
      if (value) handlers.push(value);
    } else if (ts.isCallExpression(child) && ts.isIdentifier(child.expression) && EFFECT.test(child.expression.text) && child.arguments[0]) {
      handlers.push(child.arguments[0]);
    } else if (ts.isFunctionDeclaration(child) && child.name) {
      locals.set(child.name.text, child);
    } else if (ts.isVariableDeclaration(child) && ts.isIdentifier(child.name) && child.initializer) {
      if (ts.isArrowFunction(child.initializer) || ts.isFunctionExpression(child.initializer)) locals.set(child.name.text, child.initializer);
    }
    ts.forEachChild(child, find);
  };
  if (node.body) ts.forEachChild(node.body, find);
  const walked = new Set<ts.Node>();
  const walk = (start: ts.Node) => {
    if (walked.has(start)) return;
    walked.add(start);
    const visit = (child: ts.Node) => {
      if (ts.isCallExpression(child) && ts.isIdentifier(child.expression)) calls.add(child.expression.text);
      if (ts.isIdentifier(child) && locals.has(child.text)) walk(locals.get(child.text)!);
      ts.forEachChild(child, visit);
    };
    visit(start);
  };
  for (const handler of handlers) walk(handler);
  for (const name of [...calls]) if (locals.has(name)) walk(locals.get(name)!);
  return [...calls];
}

export function analyze(code: string, id: string): Analysis {
  const source = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, true, scriptKind(id));
  const imports = new Map<string, string>();
  const imported = new Map<string, string>();
  const signatures: { name: string; params: string }[] = [];
  const exported = (statement: ts.Statement) => !!ts.getModifiers(statement as ts.HasModifiers)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const signature = (name: string, fn: ts.SignatureDeclarationBase) => {
    if (!/^[a-z_$]/.test(name) || /^use[A-Z0-9]/.test(name)) return;
    const params = fn.parameters.map((param) => param.getText(source).replace(/\s*=[\s\S]*$/, "?").replace(/\s+/g, " ")).join(", ");
    signatures.push({ name, params });
  };
  const candidates: { name: string; node: FunctionNode }[] = [];
  const moduleVars = new Set<string>();
  const dataVars = new Set<string>();

  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const from = statement.moduleSpecifier.text;
      const clause = statement.importClause;
      if (!clause || clause.isTypeOnly) continue;
      if (clause.name) imports.set(clause.name.text, from);
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) {
          if (element.isTypeOnly) continue;
          imports.set(element.name.text, from);
          imported.set(element.name.text, element.propertyName?.text ?? element.name.text);
        }
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
      candidates.push({ name: statement.name.text, node: statement });
      if (exported(statement)) signature(statement.name.text, statement);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
        const fn = unwrapFunction(declaration.initializer);
        if (fn) candidates.push({ name: declaration.name.text, node: fn });
        else {
          moduleVars.add(declaration.name.text);
          if (recordsLike(declaration.initializer)) dataVars.add(declaration.name.text);
        }
        if (fn && exported(statement)) signature(declaration.name.text, fn);
      }
    }
  }

  const functions: FoundFunction[] = [];
  for (const { name, node } of candidates) {
    if (isAsync(node)) continue;
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    if (/^use[A-Z0-9]/.test(name)) {
      functions.push({ kind: "hook", name, line, node, useCalls: [], hookCalls: [], packageHookCalls: [], nestedCalls: [] });
    } else if (/^[A-Z]/.test(name) && hasJsx(node)) {
      functions.push({ kind: "component", name, line, node, useCalls: useCallsIn(node), hookCalls: [], packageHookCalls: [], nestedCalls: handlerCallsIn(node), moduleData: dataRefs(node, dataVars) });
    }
  }
  return { source, functions, imports, imported, signatures, moduleVars };
}

type Anchorable = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function tagBase(tag: ts.JsxTagNameExpression) {
  return tag.getText().split(".")[0];
}

function collectAttributeRoots(element: Anchorable, out: Anchorable[], app: Set<string>) {
  for (const prop of element.attributes.properties) {
    if (ts.isJsxAttribute(prop) && prop.initializer) collectRoots(prop.initializer, out, app);
  }
}

function collectRoots(expr: ts.Node, out: Anchorable[], app: Set<string>) {
  if (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr) || ts.isSatisfiesExpression(expr) || ts.isNonNullExpression(expr)) {
    collectRoots(expr.expression, out, app);
  } else if (ts.isConditionalExpression(expr)) {
    collectRoots(expr.whenTrue, out, app);
    collectRoots(expr.whenFalse, out, app);
  } else if (ts.isBinaryExpression(expr)) {
    const op = expr.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) collectRoots(expr.right, out, app);
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      collectRoots(expr.left, out, app);
      collectRoots(expr.right, out, app);
    }
  } else if (ts.isJsxFragment(expr)) {
    for (const child of expr.children) collectRoots(child, out, app);
  } else if (ts.isJsxExpression(expr)) {
    if (expr.expression) collectRoots(expr.expression, out, app);
  } else if (ts.isJsxElement(expr)) {
    if (PASS_THROUGH.test(expr.openingElement.tagName.getText())) {
      for (const child of expr.children) collectRoots(child, out, app);
    } else {
      out.push(expr.openingElement);
      if (app.has(tagBase(expr.openingElement.tagName))) {
        collectAttributeRoots(expr.openingElement, out, app);
        for (const child of expr.children) collectRoots(child, out, app);
      }
    }
  } else if (ts.isJsxSelfClosingElement(expr)) {
    if (PASS_THROUGH.test(expr.tagName.getText())) return;
    out.push(expr);
    if (app.has(tagBase(expr.tagName))) collectAttributeRoots(expr, out, app);
  }
}

function returnRoots(node: FunctionNode, app: Set<string>) {
  const roots: Anchorable[] = [];
  if (!node.body) return roots;
  if (!ts.isBlock(node.body)) {
    collectRoots(node.body, roots, app);
    return roots;
  }
  const visit = (child: ts.Node) => {
    if (isFunctionLike(child)) return;
    if (ts.isReturnStatement(child) && child.expression) collectRoots(child.expression, roots, app);
    ts.forEachChild(child, visit);
  };
  ts.forEachChild(node.body, visit);
  return roots;
}

function packageHookCallsIn(node: FunctionNode, hooks: Set<string>) {
  const calls: ts.CallExpression[] = [];
  const visit = (child: ts.Node) => {
    if (isFunctionLike(child)) return;
    if (ts.isCallExpression(child) && ts.isIdentifier(child.expression) && hooks.has(child.expression.text)) calls.push(child);
    ts.forEachChild(child, visit);
  };
  if (node.body) ts.forEachChild(node.body, visit);
  return calls;
}

function tagValue(tag: ts.JsxTagNameExpression) {
  const text = tag.getText();
  return /^[a-z][\w-]*(:[\w-]+)?$/.test(text) ? JSON.stringify(text) : text;
}

function addAnchor(s: MagicString, element: Anchorable) {
  const existing = element.attributes.properties.find(
    (prop): prop is ts.JsxAttribute => ts.isJsxAttribute(prop) && prop.name.getText() === "ref",
  );
  if (existing) {
    const init = existing.initializer;
    if (init && ts.isJsxExpression(init) && init.expression) {
      s.appendLeft(init.expression.getStart(), "__liveA(");
      s.appendRight(init.expression.end, ")");
    }
    return;
  }
  s.appendLeft(element.attributes.end, ` {...__liveP(${tagValue(element.tagName)})}`);
}

function recordsLike(expr: ts.Expression): boolean {
  let node = expr;
  while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) node = node.expression;
  if (ts.isArrayLiteralExpression(node)) return node.elements.some((element) => ts.isObjectLiteralExpression(element));
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.some(
      (prop) => (ts.isPropertyAssignment(prop) && (prop.name.getText() === "id" || recordsLike(prop.initializer))) || (ts.isShorthandPropertyAssignment(prop) && prop.name.text === "id"),
    );
  }
  if (ts.isCallExpression(node)) {
    const callee = node.expression;
    return ts.isPropertyAccessExpression(callee) && BUILDS_LIST.test(callee.name.text);
  }
  return false;
}

function isDeclarationName(node: ts.Identifier) {
  const parent = node.parent;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return true;
  if (ts.isQualifiedName(parent)) return true;
  if ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent)) && parent.name === node) return true;
  if ((ts.isVariableDeclaration(parent) || ts.isParameter(parent) || ts.isBindingElement(parent) || ts.isFunctionDeclaration(parent)) && parent.name === node) return true;
  if (ts.isJsxAttribute(parent) || ts.isJsxOpeningElement(parent) || ts.isJsxSelfClosingElement(parent) || ts.isJsxClosingElement(parent)) return true;
  return ts.isTypeReferenceNode(parent) || ts.isImportSpecifier(parent);
}

function dataRefs(node: FunctionNode, names: Set<string>) {
  const found = new Set<string>();
  const visit = (child: ts.Node) => {
    if (ts.isIdentifier(child) && names.has(child.text) && !isDeclarationName(child)) found.add(child.text);
    ts.forEachChild(child, visit);
  };
  if (node.body) visit(node.body);
  return [...found];
}

function libraryProps(node: FunctionNode, library: (tag: string) => string | null) {
  const found: { tag: string; prop: string; module: string; expr: ts.Expression }[] = [];
  const visit = (child: ts.Node) => {
    if (ts.isJsxOpeningElement(child) || ts.isJsxSelfClosingElement(child)) {
      const tag = child.tagName.getText();
      const module = library(tagBase(child.tagName));
      if (module && !PASS_THROUGH.test(tag)) {
        for (const prop of child.attributes.properties) {
          if (!ts.isJsxAttribute(prop) || !prop.initializer || !ts.isJsxExpression(prop.initializer) || !prop.initializer.expression) continue;
          const name = prop.name.getText();
          const expr = prop.initializer.expression;
          if (NOT_DATA_PROP.test(name) || ts.isArrowFunction(expr) || ts.isFunctionExpression(expr) || ts.isLiteralExpression(expr) || expr.kind === ts.SyntaxKind.TrueKeyword || expr.kind === ts.SyntaxKind.FalseKeyword || expr.kind === ts.SyntaxKind.NullKeyword) continue;
          found.push({ tag, prop: name, module, expr });
        }
      }
    }
    ts.forEachChild(child, visit);
  };
  if (node.body) visit(node.body);
  return found;
}

export function transformLive(input: TransformInput) {
  const analysis = input.analysis ?? analyze(input.code, input.id);
  const appHooks = new Set(input.appHooks);
  const appComponents = new Set(input.appComponents);
  for (const found of analysis.functions) {
    if (found.kind === "hook") appHooks.add(found.name);
    else appComponents.add(found.name);
  }
  const s = new MagicString(input.code);
  const metas: string[] = [];
  const registrations: string[] = [];
  const registered = new Set<string>();
  const register = (kind: "action" | "hook", name: string, file: string, local: string) => {
    const key = `${kind}:${name}`;
    if (registered.has(key)) return;
    registered.add(key);
    registrations.push(`__liveX(${JSON.stringify({ kind, name, file })}, () => ${local});`);
  };
  const packageHooks = new Set(
    [...analysis.imports].filter(([local, from]) => /^use[A-Z0-9]/.test(local) && !appHooks.has(local) && !from.startsWith(".") && !REACT_MODULE.test(from)).map(([local]) => local),
  );
  let components = 0;
  let hooks = 0;

  for (const found of analysis.functions) {
    const node = found.node;
    if (!node.body) continue;
    let meta: string;
    const packageCalls = found.kind === "component" ? packageHookCallsIn(node, packageHooks) : [];
    if (found.kind === "component") {
      found.hookCalls = found.useCalls.filter((name) => appHooks.has(name));
      found.packageHookCalls = [...new Set(packageCalls.map((call) => (call.expression as ts.Identifier).text))];
      const decision = input.decide(found);
      if (!decision.instrument) continue;
      const actions: string[] = [];
      for (const local of found.nestedCalls) {
        const from = input.appActions?.get(local);
        if (!from) continue;
        const name = analysis.imported.get(local) ?? local;
        actions.push(name);
        register("action", name, from, local);
      }
      meta = JSON.stringify({ kind: "component", name: found.name, file: input.file, line: found.line, screen: decision.screen, ...(actions.length ? { actions } : {}) });
      components++;
    } else {
      meta = JSON.stringify({ kind: "hook", name: found.name, file: input.file, line: found.line });
      if (ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node.parent)) register("hook", found.name, input.file, found.name);
      hooks++;
    }
    const metaName = `__liveM${metas.length}`;
    metas.push(`const ${metaName} = ${meta};`);
    const isComponent = found.kind === "component";

    if (isComponent) {
      const known = new Set([...(analysis.moduleVars ?? []), ...[...(input.appActions?.keys() ?? [])].filter((local) => analysis.imports.has(local))]);
      const refs = dataRefs(node, known);
      if (refs.length) registrations.push(`${metaName}.d = () => [${refs.map((ref) => `[${JSON.stringify(ref)}, ${ref}]`).join(", ")}];`);
      const library = (tag: string) => {
        const from = analysis.imports.get(tag);
        return from && /^[A-Z]/.test(tag) && !appComponents.has(tag) && !from.startsWith(".") && !REACT_MODULE.test(from) ? from : null;
      };
      for (const item of libraryProps(node, library)) {
        const line = analysis.source.getLineAndCharacterOfPosition(item.expr.getStart()).line + 1;
        s.appendLeft(item.expr.getStart(), `__liveL(${JSON.stringify({ file: input.file, line, tag: item.tag, prop: item.prop, module: item.module })}, `);
        s.appendRight(item.expr.end, ")");
      }
      for (const root of returnRoots(node, appComponents)) addAnchor(s, root);
      for (const call of packageCalls) {
        const name = (call.expression as ts.Identifier).text;
        const line = analysis.source.getLineAndCharacterOfPosition(call.getStart()).line + 1;
        const hookMeta = `__liveM${metas.length}`;
        metas.push(`const ${hookMeta} = ${JSON.stringify({ kind: "hook", name, file: input.file, line, module: analysis.imports.get(name) })};`);
        s.appendLeft(call.getStart(), `__liveU(${hookMeta}, `);
        s.appendRight(call.end, ")");
      }
    }

    if (ts.isArrowFunction(node)) {
      s.appendLeft(node.getStart(), `${isComponent ? "__liveW" : "__liveHW"}(${metaName}, `);
      s.appendRight(node.end, ")");
    } else if (ts.isBlock(node.body)) {
      const open = node.body.getStart() + 1;
      const close = node.body.end - 1;
      s.appendLeft(open, isComponent ? ` return __liveC(${metaName}, arguments[0], () => {` : ` return __liveH(${metaName}, arguments, () => {`);
      s.appendRight(close, "});");
    }
  }

  for (const item of analysis.signatures) registrations.push(`__liveS(${JSON.stringify({ ...item, file: input.file })});`);
  if (metas.length === 0 && registrations.length === 0) return null;

  const header: string[] = [];
  if (components > 0) header.push(`import * as __liveReact from "react";`);
  header.push(`import { c as __liveC, h as __liveH, w as __liveW, hw as __liveHW, a as __liveA, p as __liveP, r as __liveR, s as __liveS, x as __liveX, u as __liveU, l as __liveL } from "${RUNTIME_ID}";`);
  if (components > 0) header.push(`__liveR(__liveReact);`);
  header.push(...metas);

  const directives = analysis.source.statements.filter(
    (statement, i, all) =>
      ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression) && all.slice(0, i).every((prior) => ts.isExpressionStatement(prior) && ts.isStringLiteral(prior.expression)),
  );
  const text = `${header.join("\n")}\n`;
  if (directives.length > 0) s.appendRight(directives[directives.length - 1].end, `\n${text}`);
  else s.prepend(text);
  if (registrations.length > 0) s.append(`\n${registrations.join("\n")}\n`);

  return {
    code: s.toString(),
    map: s.generateMap({ hires: "boundary", source: input.id, includeContent: true }),
    components,
    hooks,
  };
}
