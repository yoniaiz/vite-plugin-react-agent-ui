import ts from "typescript";

type JsxNode = ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment;

export interface ShortenOptions {
  maxDepth: number;
  maxChildren: number;
}

const ELLIPSIS = "…";
const MAX_ATTR = 48;
const MAX_TEXT = 60;
const MAX_INLINE = 88;
const MAX_WRAPPER = 44;
const MAX_TAG = 110;

export function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}${ELLIPSIS}`;
}

function isJsx(node: ts.Node): node is JsxNode {
  return ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node);
}

function firstJsx(node: ts.Node): JsxNode | undefined {
  let found: JsxNode | undefined;

  function visit(n: ts.Node) {
    if (found) return;
    if (isJsx(n)) {
      found = n;
      return;
    }
    ts.forEachChild(n, visit);
  }

  visit(node);

  return found;
}

function attribute(attr: ts.JsxAttributeLike): string {
  const sf = attr.getSourceFile();
  const text = collapse(attr.getText(sf));
  if (text.length <= MAX_ATTR) return text;

  if (ts.isJsxSpreadAttribute(attr)) return `{...${ELLIPSIS}}`;

  const name = attr.name.getText(sf);
  const init = attr.initializer;
  if (init && ts.isStringLiteral(init)) return `${name}="${clip(init.text, MAX_ATTR)}"`;

  const inner = init && ts.isJsxExpression(init) ? init.expression : undefined;
  if (inner && isJsx(inner)) {
    const tag = tagName(inner);

    return ts.isJsxSelfClosingElement(inner) ? `${name}={<${tag} ${ELLIPSIS} />}` : `${name}={<${tag}>${ELLIPSIS}</${tag}>}`;
  }

  return `${name}={${ELLIPSIS}}`;
}

function tagName(node: JsxNode): string {
  if (ts.isJsxFragment(node)) return "";
  const opening = ts.isJsxElement(node) ? node.openingElement : node;

  return opening.tagName.getText(node.getSourceFile());
}

function openTag(node: JsxNode): string {
  if (ts.isJsxFragment(node)) return "<>";

  const opening = ts.isJsxElement(node) ? node.openingElement : node;
  let head = tagName(node);
  for (const attr of opening.attributes.properties.map(attribute)) {
    if (head.length + attr.length + 1 > MAX_TAG) {
      head += ` ${ELLIPSIS}`;
      break;
    }
    head += ` ${attr}`;
  }

  return ts.isJsxSelfClosingElement(node) ? `<${head} />` : `<${head}>`;
}

function closeTag(node: JsxNode): string {
  return ts.isJsxFragment(node) ? "</>" : `</${tagName(node)}>`;
}

interface Piece {
  inline?: string;
  lines?: string[];
}

function children(node: JsxNode): readonly ts.JsxChild[] {
  return ts.isJsxSelfClosingElement(node) ? [] : node.children;
}

function render(node: JsxNode, depth: number, opts: ShortenOptions): string[] {
  const open = openTag(node);
  if (ts.isJsxSelfClosingElement(node)) return [open];

  const pieces: Piece[] = [];
  let elements = 0;
  let cut = false;

  for (const child of children(node)) {
    if (ts.isJsxText(child)) {
      const text = collapse(child.text);
      if (text) pieces.push({ inline: clip(text, MAX_TEXT) });
      continue;
    }

    if (ts.isJsxExpression(child)) {
      if (!child.expression) continue;
      const nested = firstJsx(child.expression);
      if (!nested) {
        pieces.push({ inline: clip(`{${collapse(child.expression.getText())}}`, MAX_TEXT) });
        continue;
      }

      if (elements >= opts.maxChildren || depth >= opts.maxDepth) {
        cut = true;
        continue;
      }
      elements++;

      const sf = child.getSourceFile();
      const rawBefore = collapse(sf.text.slice(child.getStart(sf), nested.getStart(sf)));
      const before = /[({]$/.test(rawBefore) ? rawBefore : `${rawBefore} `;
      const after = collapse(sf.text.slice(nested.end, child.end));
      if (before.length > MAX_WRAPPER || after.length > MAX_WRAPPER) {
        pieces.push({ inline: `{${ELLIPSIS}}` });
        continue;
      }

      const inner = render(nested, depth + 1, opts);
      const last = inner.length - 1;
      const wrapped = inner.map((line, i) => `${i === 0 ? before : ""}${line}${i === last ? after : ""}`);
      pieces.push(wrapped.length === 1 && wrapped[0].length <= MAX_TEXT ? { inline: wrapped[0] } : { lines: wrapped });
      continue;
    }

    if (isJsx(child)) {
      if (elements >= opts.maxChildren || depth >= opts.maxDepth) {
        cut = true;
        continue;
      }
      elements++;
      pieces.push({ lines: render(child, depth + 1, opts) });
    }
  }

  if (cut) pieces.push({ inline: ELLIPSIS });

  const close = closeTag(node);
  if (pieces.every((p) => p.inline !== undefined)) {
    const one = `${open}${pieces.map((p) => p.inline).join(" ")}${close}`;
    if (one.length <= MAX_INLINE) return [one];
  }

  const body = pieces.flatMap((p) => (p.inline !== undefined ? [p.inline] : p.lines ?? [])).map((l) => `  ${l}`);

  return [open, ...body, close];
}

export function shortenJsx(node: JsxNode, opts: ShortenOptions): string {
  return render(node, 1, opts).join("\n");
}
