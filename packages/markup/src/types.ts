import type { Vocabulary } from "@agent-ui/code-reader";

export interface Position {
  line: number;
  column: number;
}

export type LiteralValue = string | number | boolean | null;

export type AttributeValue =
  | { kind: "literal"; value: LiteralValue; loc: Position }
  | { kind: "expression"; code: string; elements: MarkupElement[]; loc: Position };

export type MarkupAttribute =
  | { kind: "attribute"; name: string; value: AttributeValue; loc: Position }
  | { kind: "spread"; code: string; loc: Position };

export interface MarkupElement {
  kind: "element";
  name: string | null;
  intrinsic: boolean;
  attributes: MarkupAttribute[];
  children: MarkupNode[];
  loc: Position;
}

export interface MarkupText {
  kind: "text";
  text: string;
  loc: Position;
}

export interface MarkupExpression {
  kind: "expression";
  code: string;
  elements: MarkupElement[];
  loc: Position;
}

export type MarkupNode = MarkupElement | MarkupText | MarkupExpression;

export interface MarkupTree {
  roots: MarkupElement[];
  locals: string[];
}

export type MessageKind =
  | "syntax"
  | "unknown-component"
  | "unknown-prop"
  | "value-not-allowed"
  | "missing-prop"
  | "html-attribute"
  | "nesting";

export interface MarkupMessage {
  severity: "error" | "warning";
  kind: MessageKind;
  line: number;
  column: number;
  message: string;
  component?: string;
  prop?: string;
}

export type ParseResult = { tree: MarkupTree } | { errors: MarkupMessage[] };

export type CheckResult =
  | { ok: true; warnings: MarkupMessage[] }
  | { ok: false; errors: MarkupMessage[]; warnings: MarkupMessage[] };

export type CheckVocabulary = Pick<Vocabulary, "components">;
