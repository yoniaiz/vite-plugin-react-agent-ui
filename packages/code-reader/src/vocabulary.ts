import ts from "typescript";
import type { ComponentFacts, ElementFact, ProjectContext, Value } from "./context.ts";
import { sharedPropGroups } from "./answers.ts";
import { readDesignFacts } from "./design-facts.ts";
import { clip, collapse, shortenJsx } from "./examples.ts";
import type { FileFilter } from "./filter.ts";
import type { AppMap, PropInfo, PropUsage, PropValue, Related, UsageExample, Vocabulary, VocabularyComponent } from "./types.ts";

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;
type RelationKey = Entry | string;

interface Candidate {
  node: ts.JsxElement | ts.JsxSelfClosingElement;
  file: string;
  literals: number;
}

interface Entry {
  key: unknown;
  source: "app" | "package";
  tags: Map<string, number>;
  module?: string;
  file?: string;
  declNode?: ts.Node;
  fn?: ts.SignatureDeclaration;
  first: Opening;
  plain?: Opening;
  count: number;
  files: Set<string>;
  propUses: Map<string, { count: number; values: Map<string, number> }>;
  children: Map<RelationKey, number>;
  parents: Map<RelationKey, number>;
  usedWith: Map<Entry, number>;
  candidates: Candidate[];
  name: string;
}

export const VOCABULARY_NOTE =
  "Read from source code. count is how many times the app writes the component in JSX; examples are shortened copies of the app's own markup, where … marks a cut.";

const TEXT_CHILD = "text";
const MAX_CANDIDATES = 60;
const MAX_EXAMPLES = 5;
const MAX_PROPS = 160;
const MAX_VALUES = 6;
const MAX_RELATED = 10;
const MAX_TYPE_TEXT = 120;
const MAX_CALLBACK_TEXT = 140;
const MAX_DOC = 240;
const HTML_PROP_FILES = /\/node_modules\/(@types\/react|csstype)\//;
const POLYMORPHIC_PROPS = new Set(["component", "as", "renderRoot"]);
const TARGET_PROPS = new Set(["component", "as"]);

function isPolymorphic(opening: Opening): boolean {
  return opening.attributes.properties.some((p) => ts.isJsxAttribute(p) && POLYMORPHIC_PROPS.has(p.name.getText()));
}

function openingOf(node: ts.JsxElement | ts.JsxSelfClosingElement): Opening {
  return ts.isJsxElement(node) ? node.openingElement : node;
}

function increment<K>(map: Map<K, number>, key: K, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function top<K>(map: Map<K, number>, limit: number, name: (k: K) => string | undefined): Related[] {
  return [...map.entries()]
    .map(([k, count]) => ({ name: name(k), count }))
    .filter((r): r is Related => !!r.name)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function mostUsed(tags: Map<string, number>): string {
  return [...tags.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

export function buildVocabulary(ctx: ProjectContext, map: Omit<AppMap, "stats">, filter: FileFilter, designDoc: string | false | undefined): Omit<Vocabulary, "stats"> & { files: number; cssFiles: number } {
  const { checker } = ctx;
  const entries = new Map<unknown, Entry>();
  const filesWith = new Map<string, Set<Entry>>();
  let counted = 0;

  const screenLocs = new Set(
    map.screens.flatMap((s) => (s.component?.loc ? [`${s.component.loc.file}:${s.component.loc.line}`] : [])),
  );

  function tagNameNode(opening: Opening): ts.Node {
    const tag = opening.tagName;

    return ts.isPropertyAccessExpression(tag) ? tag.name : tag;
  }

  function canonicalTag(opening: Opening, written: string): string {
    let leftmost: ts.Expression = opening.tagName as ts.Expression;
    while (ts.isPropertyAccessExpression(leftmost)) leftmost = leftmost.expression;
    if (!ts.isIdentifier(leftmost)) return written;

    const specifier = checker.getSymbolAtLocation(leftmost)?.declarations?.[0];
    if (!specifier || !ts.isImportSpecifier(specifier) || !specifier.propertyName) return written;

    return specifier.propertyName.text + written.slice(leftmost.text.length);
  }

  function entryFor(el: ElementFact, file: string): Entry | undefined {
    const target = el.target;
    if (target.kind !== "project" && target.kind !== "package") return undefined;
    if (!/^[A-Z]/.test(el.tag)) return undefined;
    if (target.kind === "project" && filter.excluded(target.file)) return undefined;

    const node = el.node;
    if (ts.isJsxFragment(node)) return undefined;
    const opening = openingOf(node);

    const key = target.kind === "project" ? target.decl.node : ctx.declarationOf(tagNameNode(opening)) ?? `${target.module}:${el.tag}`;
    let entry = entries.get(key);
    if (!entry) {
      entry = {
        key,
        source: target.kind === "project" ? "app" : "package",
        tags: new Map(),
        module: target.kind === "package" ? target.module : undefined,
        file: target.kind === "project" ? target.file : undefined,
        declNode: target.kind === "project" ? target.decl.node : undefined,
        fn: target.kind === "project" ? target.decl.fn : undefined,
        first: opening,
        count: 0,
        files: new Set(),
        propUses: new Map(),
        children: new Map(),
        parents: new Map(),
        usedWith: new Map(),
        candidates: [],
        name: el.tag,
      };
      entries.set(key, entry);
    }
    if (!entry.plain && !isPolymorphic(opening)) entry.plain = opening;

    increment(entry.tags, canonicalTag(opening, el.tag));
    entry.count++;
    entry.files.add(file);

    return entry;
  }

  function usageValue(facts: ComponentFacts, value: Value): string {
    switch (value.kind) {
      case "text":
        return JSON.stringify(value.text);
      case "literal":
        return `{${String(value.value)}}`;
      case "elements": {
        const first = facts.elements[value.indexes[0]];

        return first && first.tag ? `{<${first.tag} />}` : "{<>…</>}";
      }
      default:
        return "{…}";
    }
  }

  function childIndexes(values: Value[]): number[] {
    return values.flatMap((v) => {
      if (v.kind === "elements" || v.kind === "map") return v.indexes;
      if (v.kind === "either") return childIndexes(v.options);

      return [];
    });
  }

  function hasText(values: Value[]): boolean {
    return values.some((v) => {
      if (v.kind === "either") return hasText(v.options);

      return v.kind === "text" || v.kind === "data" || v.kind === "translation" || v.kind === "prop";
    });
  }

  for (const sf of ctx.projectFiles()) {
    const file = ctx.relativeFile(sf);
    if (!filter.counts(file)) continue;
    counted++;

    const facts = ctx.facts(sf);
    const own = facts.elements.map((el) => entryFor(el, file));
    const used = new Set<Entry>();

    function relationOf(index: number): RelationKey[] {
      const el = facts.elements[index];
      if (!el) return [];
      if (el.target.kind === "fragment") return childIndexes(el.children).flatMap(relationOf);
      if (el.target.kind === "intrinsic") return [el.tag];

      const entry = own[index];

      return entry ? [entry] : [];
    }

    function directChildren(index: number): number[] {
      const el = facts.elements[index];

      return childIndexes(el.children).flatMap((i) => (facts.elements[i]?.target.kind === "fragment" ? directChildren(i) : [i]));
    }

    facts.elements.forEach((el, index) => {
      const entry = own[index];
      const parentKeys = el.target.kind === "fragment" ? [] : relationOf(index);

      for (const childIndex of directChildren(index)) {
        const childEntry = own[childIndex];
        for (const parentKey of parentKeys) if (childEntry) increment(childEntry.parents, parentKey);
      }

      if (!entry) return;
      used.add(entry);

      for (const childIndex of directChildren(index)) for (const key of relationOf(childIndex)) increment(entry.children, key);
      if (hasText(el.children)) increment(entry.children, TEXT_CHILD);

      let literals = 0;
      for (const [name, value] of el.attrs) {
        if (name === "key") continue;
        const prop = entry.propUses.get(name) ?? { count: 0, values: new Map() };
        prop.count++;
        increment(prop.values, usageValue(facts, value));
        entry.propUses.set(name, prop);
        if (value.kind === "text" || value.kind === "literal") literals++;
      }
      if (el.children.some((c) => c.kind === "text")) literals++;

      if (entry.candidates.length < MAX_CANDIDATES && !ts.isJsxFragment(el.node)) {
        entry.candidates.push({ node: el.node, file, literals });
      }
    });

    filesWith.set(file, used);
  }

  for (const used of filesWith.values()) {
    for (const a of used) for (const b of used) if (a !== b) increment(a.usedWith, b);
  }

  const all = [...entries.values()];
  for (const entry of all) entry.name = mostUsed(entry.tags);

  const byName = new Map<string, Entry[]>();
  for (const entry of all) byName.set(entry.name, [...(byName.get(entry.name) ?? []), entry]);

  function idOf(entry: Entry): string {
    const same = byName.get(entry.name) ?? [];
    if (same.length < 2) return entry.name;

    return `${entry.name} (${entry.module ?? entry.file})`;
  }

  function relationName(key: RelationKey): string | undefined {
    return typeof key === "string" ? key : idOf(key);
  }

  function familyRoot(entry: Entry): Entry | undefined {
    const dot = entry.name.indexOf(".");
    if (dot < 0) return undefined;

    const root = entry.name.slice(0, dot);

    return (byName.get(root) ?? []).find((e) => e.module === entry.module && e.file === undefined) ?? (byName.get(root) ?? [])[0];
  }

  function symbolDoc(symbol: ts.Symbol | undefined): string | undefined {
    if (!symbol) return undefined;
    const doc = collapse(ts.displayPartsToString(symbol.getDocumentationComment(checker)));

    return doc ? clip(doc, MAX_DOC) : undefined;
  }

  function componentDoc(entry: Entry): string | undefined {
    let symbol = checker.getSymbolAtLocation(tagNameNode(entry.first));
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);

    return symbolDoc(symbol);
  }

  function destructuredDefaults(fn: ts.SignatureDeclaration | undefined): Map<string, string> {
    const out = new Map<string, string>();
    const param = fn?.parameters[0];
    if (!param || !ts.isObjectBindingPattern(param.name)) return out;

    for (const el of param.name.elements) {
      const key = el.propertyName ?? el.name;
      if (el.initializer && ts.isIdentifier(key)) out.set(key.text, clip(collapse(el.initializer.getText()), MAX_TYPE_TEXT));
    }

    return out;
  }

  function declaredIn(decl: ts.Declaration | undefined): string | undefined {
    const parent = decl?.parent;
    if (!parent) return undefined;
    if (ts.isInterfaceDeclaration(parent)) return parent.name.text;
    if (ts.isTypeLiteralNode(parent) && ts.isTypeAliasDeclaration(parent.parent)) return parent.parent.name.text;

    return undefined;
  }

  function literalValues(type: ts.Type): { values?: PropValue[]; open?: boolean } {
    const parts = type.isUnion() ? type.types : [type];
    const values: PropValue[] = [];
    let open = false;
    let booleans = 0;

    for (const part of parts) {
      if (part.isStringLiteral() || part.isNumberLiteral()) values.push(part.value);
      else if (part.flags & ts.TypeFlags.BooleanLiteral) booleans++;
      else if (!(part.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null))) open = true;
    }

    if (!values.length) return {};
    if (booleans) values.push(...(booleans === 2 ? [true, false] : []));

    return { values, open: open || undefined };
  }

  function propInfo(symbol: ts.Symbol, at: Opening, required: boolean, defaults: Map<string, string>): PropInfo {
    const decl = symbol.declarations?.[0];
    const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(symbol, at));
    const typeNode = decl && (ts.isPropertySignature(decl) || ts.isPropertyDeclaration(decl)) ? decl.type : undefined;
    const typeText = clip(collapse(typeNode ? typeNode.getText() : checker.typeToString(type)), MAX_TYPE_TEXT);

    const info: PropInfo = { name: symbol.name, type: typeText, required };
    const { values, open } = literalValues(type);
    if (values) info.values = values;
    if (open) info.openValues = true;

    const signatures = type.getCallSignatures();
    if (signatures.length && !type.getConstructSignatures().length) {
      info.callback = clip(collapse(checker.signatureToString(signatures[0])), MAX_CALLBACK_TEXT);
    }

    const doc = symbolDoc(symbol);
    if (doc) info.doc = doc;

    const tagDefault = symbol.getJsDocTags(checker).find((t) => t.name === "default");
    const fallback = defaults.get(symbol.name) ?? (tagDefault?.text ? collapse(ts.displayPartsToString(tagDefault.text)) : undefined);
    if (fallback) info.default = fallback;

    const from = declaredIn(decl);
    if (from && !(decl && HTML_PROP_FILES.test(decl.getSourceFile().fileName))) info.from = from;

    return info;
  }

  function isHtmlProp(symbol: ts.Symbol): boolean {
    if (symbol.name === "children") return false;

    const decls = symbol.declarations ?? [];

    return decls.length > 0 && decls.every((d) => HTML_PROP_FILES.test(d.getSourceFile().fileName));
  }

  function targetPropDeclarations(site: Opening): Set<ts.Declaration> {
    const declarations = new Set<ts.Declaration>();
    for (const attribute of site.attributes.properties) {
      if (!ts.isJsxAttribute(attribute) || !TARGET_PROPS.has(attribute.name.getText())) continue;
      const initializer = attribute.initializer;
      if (!initializer || !ts.isJsxExpression(initializer) || !initializer.expression) continue;

      const target = checker.getTypeAtLocation(initializer.expression);
      for (const signature of [...target.getCallSignatures(), ...target.getConstructSignatures()]) {
        const param = signature.parameters[0];
        if (!param) continue;
        for (const p of checker.getPropertiesOfType(checker.getTypeOfSymbolAtLocation(param, site))) {
          for (const d of p.declarations ?? []) declarations.add(d);
        }
      }
    }

    return declarations;
  }

  function propsOf(entry: Entry): { props: PropInfo[]; htmlProps: number } {
    const site = entry.plain ?? entry.first;
    const type = checker.getContextualType(site.attributes);
    if (!type) return { props: [], htmlProps: 0 };

    const foreign = targetPropDeclarations(site);
    const fromTarget = (symbol: ts.Symbol) => {
      const decls = symbol.declarations ?? [];
      return decls.length > 0 && decls.every((d) => foreign.has(d));
    };

    const parts = type.isUnion() ? type.types : [type];
    const merged = new Map<string, { symbol: ts.Symbol; required: boolean; seen: number }>();
    for (const part of parts) {
      for (const symbol of checker.getPropertiesOfType(part)) {
        const required = !(symbol.flags & ts.SymbolFlags.Optional);
        const known = merged.get(symbol.name);
        if (known) {
          known.required &&= required;
          known.seen++;
        } else {
          merged.set(symbol.name, { symbol, required, seen: 1 });
        }
      }
    }

    const defaults = destructuredDefaults(entry.fn);
    const props: PropInfo[] = [];
    let htmlProps = 0;
    for (const { symbol, required, seen } of merged.values()) {
      if (symbol.name === "key") continue;
      if (fromTarget(symbol) && !isHtmlProp(symbol)) continue;
      if (isHtmlProp(symbol)) {
        htmlProps++;
        continue;
      }
      if (props.length < MAX_PROPS) props.push(propInfo(symbol, site, required && seen === parts.length, defaults));
    }

    return { props, htmlProps };
  }

  function membersOf(entry: Entry): string[] | undefined {
    if (entry.name.includes(".")) return undefined;

    const type = checker.getTypeAtLocation(entry.first.tagName);
    const members = checker
      .getPropertiesOfType(type)
      .filter((p) => /^[A-Z]/.test(p.name))
      .filter((p) => {
        const t = checker.getTypeOfSymbolAtLocation(p, entry.first);

        return t.getCallSignatures().length > 0 || t.getConstructSignatures().length > 0;
      })
      .map((p) => `${entry.name}.${p.name}`);

    return members.length ? members : undefined;
  }

  function examplesOf(entry: Entry, members: string[]): UsageExample[] {
    const opts = members.length ? { maxDepth: 4, maxChildren: 2 } : { maxDepth: 3, maxChildren: 3 };
    const scored = entry.candidates.map((c) => {
      const code = shortenJsx(c.node, opts);
      const hidden = (code.match(/\{…\}/g) ?? []).length;
      const cuts = (code.match(/…/g) ?? []).length - hidden;
      let score = Math.min(c.literals, 4) - cuts / 2 - hidden * 3;
      if (entry.file && c.file !== entry.file) score += 4;
      if (code.length < 24) score -= 2;
      if (code.length > 420) score -= 3;
      score += 2 * members.filter((m) => code.includes(`<${m}`)).length;

      return { code, score, loc: ctx.loc(c.node) };
    });

    scored.sort((a, b) => b.score - a.score || a.code.length - b.code.length);

    const picked: typeof scored = [];
    const files = new Set<string>();
    const codes = new Set<string>();
    for (const pass of [true, false]) {
      for (const s of scored) {
        if (picked.length >= MAX_EXAMPLES) break;
        if (codes.has(s.code) || (pass && files.has(s.loc.file))) continue;
        picked.push(s);
        files.add(s.loc.file);
        codes.add(s.code);
      }
    }

    return picked.map(({ code, loc }) => ({ code, loc }));
  }

  function propUsage(entry: Entry): PropUsage[] {
    return [...entry.propUses.entries()]
      .map(([name, p]) => ({
        name,
        count: p.count,
        values: [...p.values.entries()]
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
          .slice(0, MAX_VALUES),
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  const components: VocabularyComponent[] = all.map((entry) => {
    const members = membersOf(entry);
    const usedMembers = (members ?? []).filter((m) => byName.has(m));
    const { props, htmlProps } = propsOf(entry);
    const root = familyRoot(entry);
    const loc = entry.declNode ? ctx.loc(entry.declNode) : undefined;

    const component: VocabularyComponent = {
      id: idOf(entry),
      name: entry.name,
      source: entry.source,
      count: entry.count,
      files: entry.files.size,
      props,
      htmlProps,
      usage: {
        props: propUsage(entry),
        children: top(entry.children, MAX_RELATED, relationName),
        parents: top(entry.parents, MAX_RELATED, relationName),
        usedWith: top(entry.usedWith, MAX_RELATED, relationName),
      },
      examples: examplesOf(entry, usedMembers),
    };

    if (entry.file) component.file = entry.file;
    if (entry.module) component.module = entry.module;
    if (loc) component.loc = loc;
    if (root && root !== entry) component.family = idOf(root);
    const description = componentDoc(entry);
    if (description) component.description = description;
    if (loc && screenLocs.has(`${loc.file}:${loc.line}`)) component.screen = true;
    if (members) component.members = members;

    return component;
  });

  const groups = sharedPropGroups({ components });
  for (const c of components) {
    const shared = (p: PropInfo) => (p.from && groups.has(p.from) ? 1 : 0);
    c.props = c.props.map((p, i) => ({ p, i })).sort((a, b) => shared(a.p) - shared(b.p) || a.i - b.i).map(({ p }) => p);
  }

  components.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));

  const design = readDesignFacts(ctx, filter, designDoc);

  return {
    version: 1,
    note: VOCABULARY_NOTE,
    components,
    tokens: design.tokens,
    libraryVariables: design.libraryVariables,
    designDocument: design.designDocument,
    files: counted,
    cssFiles: design.cssFiles,
  };
}

