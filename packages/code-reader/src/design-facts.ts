import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import type { ProjectContext } from "./context.ts";
import type { FileFilter } from "./filter.ts";
import type { DesignDocument, DesignToken, Related } from "./types.ts";

export interface DesignFacts {
  tokens: DesignToken[];
  libraryVariables: Related[];
  designDocument?: DesignDocument;
  cssFiles: number;
}

const STYLE_EXTENSIONS = new Set([".css", ".scss", ".sass", ".less", ".pcss"]);
const SKIPPED_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage", "storybook-static"]);
const MAX_STYLE_FILES = 300;
const MAX_STYLE_BYTES = 1_000_000;
const MAX_TOKEN_VALUE = 300;
const MAX_THEME_ENTRIES = 120;
const MAX_THEME_DEPTH = 5;
const MAX_LIBRARY_VARIABLES = 40;
const MAX_DOCUMENT_CHARS = 16_000;
const DESIGN_DOC_NAMES = ["DESIGN.md", "design.md", "Design.md"];
const THEME_FUNCTIONS = new Set(["createTheme", "extendTheme", "createMuiTheme", "mergeThemeOverrides"]);
const VAR_REFERENCE = /var\(\s*(--[\w-]+)/g;

function styleFiles(root: string, filter: FileFilter): string[] {
  const found: string[] = [];

  function walk(dir: string) {
    if (found.length >= MAX_STYLE_FILES) return;

    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;

      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name) && !filter.excluded(rel)) walk(full);
        continue;
      }

      if (STYLE_EXTENSIONS.has(path.extname(entry.name)) && filter.counts(rel) && statSync(full).size <= MAX_STYLE_BYTES) {
        found.push(rel);
      }
    }
  }

  walk(root);

  return found.sort();
}

function blankComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
}

interface RawToken {
  name: string;
  value: string;
  selector: string;
  line: number;
}

export function parseStyleTokens(source: string, preprocessorVariables: boolean): RawToken[] {
  const text = blankComments(source);
  const out: RawToken[] = [];
  const stack: string[] = [];
  let start = 0;
  let quote: string | undefined;
  let parens = 0;

  function lineAt(index: number): number {
    let line = 1;
    for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;

    return line;
  }

  function declaration(end: number) {
    const raw = text.slice(start, end);
    const offset = raw.length - raw.trimStart().length;
    const match = /^\s*(--[\w-]+|\$[\w-]+)\s*:\s*([\s\S]*)$/.exec(raw);
    if (!match) return;

    const [, name, value] = match;
    if (name.startsWith("$") && !preprocessorVariables) return;

    const cleaned = value.replace(/\s*!default\s*$/, "").replace(/\s+/g, " ").trim();
    if (!cleaned) return;

    out.push({ name, value: cleaned.slice(0, MAX_TOKEN_VALUE), selector: stack.join(" ") || ":root", line: lineAt(start + offset) });
  }

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote && text[i - 1] !== "\\") quote = undefined;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") parens++;
    if (ch === ")") parens = Math.max(0, parens - 1);
    if (parens > 0) continue;

    if (ch === "{") {
      stack.push(text.slice(start, i).replace(/\s+/g, " ").trim());
      start = i + 1;
    } else if (ch === "}") {
      declaration(i);
      stack.pop();
      start = i + 1;
    } else if (ch === ";") {
      declaration(i);
      start = i + 1;
    }
  }

  return out;
}

function countReferences(texts: string[]): Map<string, number> {
  const uses = new Map<string, number>();
  for (const text of texts) {
    for (const match of text.matchAll(VAR_REFERENCE)) uses.set(match[1], (uses.get(match[1]) ?? 0) + 1);
  }

  return uses;
}

function themeValue(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return String(value);
  if (Array.isArray(value) && value.every((v) => v === null || ["string", "number", "boolean"].includes(typeof v))) {
    return JSON.stringify(value).slice(0, MAX_TOKEN_VALUE);
  }

  return undefined;
}

function flattenTheme(value: unknown, prefix: string, depth: number, out: [string, string][]) {
  if (out.length >= MAX_THEME_ENTRIES) return;

  const direct = themeValue(value);
  if (direct !== undefined) {
    if (prefix) out.push([prefix, direct]);
    return;
  }

  if (!value || typeof value !== "object" || depth >= MAX_THEME_DEPTH) return;

  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    flattenTheme(inner, prefix ? `${prefix}.${key}` : key, depth + 1, out);
  }
}

function themeTokens(ctx: ProjectContext, filter: FileFilter): DesignToken[] {
  const out: DesignToken[] = [];

  for (const sf of ctx.projectFiles()) {
    const file = ctx.relativeFile(sf);
    if (!filter.counts(file)) continue;

    function visit(node: ts.Node) {
      if (ts.isCallExpression(node)) {
        const name = ctx.calleeName(node);
        const decl = name && THEME_FUNCTIONS.has(name) ? ctx.declarationOf(ts.isPropertyAccessExpression(node.expression) ? node.expression.name : node.expression) : undefined;
        const fromPackage = decl && !ctx.isProjectFile(decl.getSourceFile());
        const arg = node.arguments.find((a) => ts.isObjectLiteralExpression(a) || ts.isIdentifier(a));

        if (fromPackage && arg) {
          const entries: [string, string][] = [];
          flattenTheme(ctx.staticValue(arg, new Map()), "", 0, entries);
          const loc = ctx.loc(node);
          for (const [key, value] of entries) {
            out.push({ name: key, value, source: "theme", file, line: loc.line, selector: name, uses: 0 });
          }
        }
      }
      ts.forEachChild(node, visit);
    }

    visit(sf);
  }

  return out;
}

function designDocument(root: string, option: string | false | undefined): DesignDocument | undefined {
  if (option === false) return undefined;

  const candidates = option ? [option] : DESIGN_DOC_NAMES;
  for (const name of candidates) {
    const full = path.resolve(root, name);
    if (!existsSync(full) || !statSync(full).isFile()) continue;

    const text = readFileSync(full, "utf8").replace(/\r\n/g, "\n").trim();
    const truncated = text.length > MAX_DOCUMENT_CHARS;

    return {
      file: path.relative(root, full).split(path.sep).join("/"),
      text: truncated ? text.slice(0, MAX_DOCUMENT_CHARS) : text,
      chars: text.length,
      truncated,
    };
  }

  return undefined;
}

export function readDesignFacts(ctx: ProjectContext, filter: FileFilter, designDoc: string | false | undefined): DesignFacts {
  const files = styleFiles(ctx.root, filter);
  const texts = files.map((f) => readFileSync(path.join(ctx.root, f), "utf8"));
  const sourceTexts = ctx.projectFiles().filter((sf) => filter.counts(ctx.relativeFile(sf))).map((sf) => sf.text);
  const uses = countReferences([...texts, ...sourceTexts]);

  const tokens: DesignToken[] = [];
  files.forEach((file, i) => {
    const preprocessor = /\.(scss|sass)$/.test(file);
    for (const raw of parseStyleTokens(texts[i], preprocessor)) {
      tokens.push({ ...raw, source: "css", file, uses: uses.get(raw.name) ?? 0 });
    }
  });

  const defined = new Set(tokens.map((t) => t.name));
  const libraryVariables = [...uses.entries()]
    .filter(([name]) => !defined.has(name))
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, MAX_LIBRARY_VARIABLES);

  return {
    tokens: [...tokens, ...themeTokens(ctx, filter)],
    libraryVariables,
    designDocument: designDocument(ctx.root, designDoc),
    cssFiles: files.length,
  };
}
