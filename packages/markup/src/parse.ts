import { parse as parseTokens } from "sucrase/dist/parser/index.js";
import { IdentifierRole, type Token } from "sucrase/dist/parser/tokenizer/index.js";
import { TokenType } from "sucrase/dist/parser/tokenizer/types.js";
import type {
  AttributeValue,
  LiteralValue,
  MarkupAttribute,
  MarkupElement,
  MarkupMessage,
  MarkupNode,
  ParseResult,
  Position,
} from "./types.ts";

interface Braced {
  code: string;
  elements: MarkupElement[];
  literal?: { value: LiteralValue };
  empty: boolean;
  loc: Position;
}

const DECLARATION_ROLES = new Set<IdentifierRole | null>([
  IdentifierRole.TopLevelDeclaration,
  IdentifierRole.FunctionScopedDeclaration,
  IdentifierRole.BlockScopedDeclaration,
  IdentifierRole.ObjectShorthandTopLevelDeclaration,
  IdentifierRole.ObjectShorthandFunctionScopedDeclaration,
  IdentifierRole.ObjectShorthandBlockScopedDeclaration,
]);
const OPENING_BRACES = new Set([TokenType.braceL, TokenType.dollarBraceL, TokenType.braceBarL]);
const CLOSING_BRACES = new Set([TokenType.braceR, TokenType.braceBarR]);
const SUCRASE_POSITION = /\s*\(\d+:\d+\)$/;

class MarkupSyntaxError extends Error {
  readonly loc: Position;

  constructor(message: string, loc: Position) {
    super(message);
    this.loc = loc;
  }
}

class TokenReader {
  i = 0;
  private readonly source: string;
  private readonly tokens: Token[];
  private readonly lineStarts: number[] = [0];

  constructor(source: string, tokens: Token[]) {
    this.source = source;
    this.tokens = tokens;
    for (let index = 0; index < source.length; index++) {
      if (source.charCodeAt(index) === 10) this.lineStarts.push(index + 1);
    }
  }

  roots(): MarkupElement[] {
    const roots: MarkupElement[] = [];
    while (this.i < this.tokens.length) {
      if (this.is(TokenType.jsxTagStart)) roots.push(this.element());
      else this.i++;
    }
    return roots;
  }

  locals(): string[] {
    const names = new Set<string>();
    for (const token of this.tokens) {
      if (token.type === TokenType.name && DECLARATION_ROLES.has(token.identifierRole)) names.add(this.text(token));
    }
    return [...names];
  }

  private element(): MarkupElement {
    const open = this.tokens[this.i];
    const loc = this.position(open.start);
    this.i++;

    if (this.is(TokenType.jsxTagEnd)) {
      this.i++;
      return { kind: "element", name: null, intrinsic: false, attributes: [], children: this.children(null, loc), loc };
    }

    const name = this.tagName();
    const intrinsic = /^[a-z]/.test(name) && !/[.:]/.test(name);
    const attributes: MarkupAttribute[] = [];

    for (;;) {
      const token = this.tokens[this.i];
      if (!token || token.type === TokenType.eof) throw new MarkupSyntaxError(`<${name}> is never closed.`, loc);

      if (token.type === TokenType.slash) {
        this.i += 2;
        return { kind: "element", name, intrinsic, attributes, children: [], loc };
      }

      if (token.type === TokenType.jsxTagEnd) {
        this.i++;
        return { kind: "element", name, intrinsic, attributes, children: this.children(name, loc), loc };
      }

      if (token.type === TokenType.braceL) {
        const spread = this.braced();
        attributes.push({ kind: "spread", code: spread.code.replace(/^\s*\.\.\./, ""), loc: spread.loc });
        continue;
      }

      if (token.type === TokenType.jsxName) {
        attributes.push(this.attribute());
        continue;
      }

      this.i++;
    }
  }

  private attribute(): MarkupAttribute {
    const first = this.tokens[this.i];
    const loc = this.position(first.start);
    let name = this.text(first);
    this.i++;

    if (this.is(TokenType.colon)) {
      name += `:${this.text(this.tokens[this.i + 1])}`;
      this.i += 2;
    }

    if (!this.is(TokenType.eq)) return { kind: "attribute", name, value: { kind: "literal", value: true, loc }, loc };
    this.i++;

    return { kind: "attribute", name, value: this.attributeValue(), loc };
  }

  private attributeValue(): AttributeValue {
    const token = this.tokens[this.i];
    const loc = this.position(token.start);

    if (token.type === TokenType.string) {
      this.i++;
      return { kind: "literal", value: this.text(token).slice(1, -1), loc };
    }

    if (token.type === TokenType.jsxTagStart) {
      const element = this.element();
      const end = this.tokens[this.i - 1].end;
      return { kind: "expression", code: this.source.slice(token.start, end), elements: [element], loc };
    }

    const braced = this.braced();
    if (braced.literal) return { kind: "literal", value: braced.literal.value, loc: braced.loc };
    return { kind: "expression", code: braced.code, elements: braced.elements, loc: braced.loc };
  }

  private braced(): Braced {
    const open = this.tokens[this.i];
    this.i++;
    const first = this.i;
    const elements: MarkupElement[] = [];
    let depth = 1;
    let directTokens = 0;

    for (;;) {
      const token = this.tokens[this.i];
      if (!token || token.type === TokenType.eof) throw new MarkupSyntaxError("A { is never closed.", this.position(open.start));

      if (token.type === TokenType.jsxTagStart) {
        elements.push(this.element());
        directTokens = Number.POSITIVE_INFINITY;
        continue;
      }

      if (OPENING_BRACES.has(token.type)) depth++;
      if (CLOSING_BRACES.has(token.type)) depth--;
      if (depth === 0) break;
      directTokens++;
      this.i++;
    }

    const close = this.tokens[this.i];
    this.i++;
    const code = this.source.slice(open.end, close.start);
    const inner = this.tokens.slice(first, first + directTokens);
    const literal = Number.isFinite(directTokens) ? this.literal(inner) : undefined;
    const start = inner[0]?.start ?? open.end;
    return { code, elements, literal, empty: directTokens === 0, loc: this.position(start) };
  }

  private literal(tokens: Token[]): { value: LiteralValue } | undefined {
    const [first, second, third] = tokens;
    if (tokens.length === 1) {
      if (first.type === TokenType.string) return { value: unquote(this.text(first)) };
      if (first.type === TokenType.num) return number(this.text(first));
      if (first.type === TokenType._true) return { value: true };
      if (first.type === TokenType._false) return { value: false };
      if (first.type === TokenType._null) return { value: null };
    }

    if (tokens.length === 2 && first.type === TokenType.minus && second.type === TokenType.num) {
      const value = number(this.text(second));
      return value && { value: -(value.value as number) };
    }

    if (tokens.length === 3 && first.type === TokenType.backQuote && second.type === TokenType.template && third.type === TokenType.backQuote) {
      return { value: this.text(second) };
    }

    return undefined;
  }

  private children(openName: string | null, openLoc: Position): MarkupNode[] {
    const nodes: MarkupNode[] = [];
    const label = openName ?? "";

    for (;;) {
      const token = this.tokens[this.i];
      if (!token || token.type === TokenType.eof) {
        throw new MarkupSyntaxError(`<${label}> opened at ${openLoc.line}:${openLoc.column} is never closed. Close it with </${label}>.`, openLoc);
      }

      if (token.type === TokenType.jsxText) {
        const raw = this.text(token);
        const text = raw.replace(/\s+/g, " ").trim();
        if (text) nodes.push({ kind: "text", text, loc: this.position(token.start + raw.search(/\S/)) });
        this.i++;
        continue;
      }

      if (token.type === TokenType.braceL) {
        const braced = this.braced();
        if (!braced.empty) {
          nodes.push({ kind: "expression", code: braced.code, elements: braced.elements, loc: braced.loc });
        }
        continue;
      }

      if (token.type === TokenType.jsxTagStart && this.tokens[this.i + 1]?.type === TokenType.slash) {
        this.i += 2;
        const closeName = this.is(TokenType.jsxTagEnd) ? null : this.tagName();
        this.i++;
        if (closeName !== openName) {
          throw new MarkupSyntaxError(
            `</${closeName ?? ""}> does not close <${label}>, opened at ${openLoc.line}:${openLoc.column}. Close it with </${label}>.`,
            this.position(token.start),
          );
        }
        return nodes;
      }

      if (token.type === TokenType.jsxTagStart) {
        nodes.push(this.element());
        continue;
      }

      this.i++;
    }
  }

  private tagName(): string {
    let name = this.text(this.tokens[this.i]);
    this.i++;
    while (this.is(TokenType.dot) || this.is(TokenType.colon)) {
      name += this.text(this.tokens[this.i]) + this.text(this.tokens[this.i + 1]);
      this.i += 2;
    }
    return name;
  }

  private is(type: TokenType): boolean {
    return this.tokens[this.i]?.type === type;
  }

  private text(token: Token): string {
    return this.source.slice(token.start, token.end);
  }

  position(offset: number): Position {
    let low = 0;
    let high = this.lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (this.lineStarts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return { line: low + 1, column: offset - this.lineStarts[low] + 1 };
  }
}

export function parseMarkup(source: string): ParseResult {
  let tokens: Token[];
  try {
    tokens = parseTokens(source, true, false, false).tokens;
  } catch (error) {
    return { errors: [sucraseError(error)] };
  }

  const reader = new TokenReader(source, tokens);
  try {
    const roots = reader.roots();
    return { tree: { roots, locals: reader.locals() } };
  } catch (error) {
    if (!(error instanceof MarkupSyntaxError)) throw error;
    return { errors: [syntaxMessage(error.message, error.loc)] };
  }
}

function sucraseError(error: unknown): MarkupMessage {
  const message = error instanceof Error ? error.message : String(error);
  const loc = (error as { loc?: Position }).loc ?? { line: 1, column: 1 };
  return syntaxMessage(`${message.replace(SUCRASE_POSITION, "")}.`, loc);
}

function syntaxMessage(message: string, loc: Position): MarkupMessage {
  return { severity: "error", kind: "syntax", line: loc.line, column: loc.column, message: `Syntax error: ${message}` };
}

function unquote(text: string): string {
  const body = text.slice(1, -1);
  const json = text[0] === '"' ? text : `"${body.replace(/\\'/g, "'").replace(/"/g, '\\"')}"`;
  try {
    return JSON.parse(json) as string;
  } catch {
    return body;
  }
}

function number(text: string): { value: number } | undefined {
  const value = Number(text.replace(/_/g, ""));
  return Number.isNaN(value) ? undefined : { value };
}
